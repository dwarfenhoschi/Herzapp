import { supabase } from './supabase'

export type CheatCategory = { id: string; name: string; emoji: string; position: number }
export type CheatTool = { id: string; category_id: string; title: string; description: string; position: number; created_by: string | null; updated_at: string }
export type CheatMedia = { id: string; tool_id: string; kind: 'photo' | 'video' | 'link'; storage_path: string | null; url: string | null; caption: string; created_at: string }

export const MAX_VIDEO_MB = 50

// Shrinks photos to at most 1600 px on the long side as JPEG, to save storage.
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.85))
}

export async function uploadMedia(householdId: string, toolId: string, file: File): Promise<string | null> {
  const isVideo = file.type.startsWith('video/')
  if (isVideo && file.size > MAX_VIDEO_MB * 1024 * 1024) return `Das Video ist zu groß (max. ${MAX_VIDEO_MB} MB).`
  const body = isVideo ? file : await compressImage(file)
  const ext = isVideo ? (file.name.split('.').pop() || 'mp4') : 'jpg'
  const path = `${householdId}/${toolId}/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('cheatsheet').upload(path, body, { contentType: isVideo ? file.type : 'image/jpeg' })
  if (error) return 'Hochladen fehlgeschlagen.'
  const { error: dbError } = await supabase.from('cheat_media').insert({ tool_id: toolId, kind: isVideo ? 'video' : 'photo', storage_path: path })
  if (dbError) {
    await supabase.storage.from('cheatsheet').remove([path])
    return 'Speichern fehlgeschlagen.'
  }
  return null
}

export async function deleteMedia(m: CheatMedia) {
  if (m.storage_path) await supabase.storage.from('cheatsheet').remove([m.storage_path])
  await supabase.from('cheat_media').delete().eq('id', m.id)
}

// Removes the stored files of the given tools before their rows are deleted.
export async function removeToolFiles(toolIds: string[]) {
  if (!toolIds.length) return
  const { data } = await supabase.from('cheat_media').select('storage_path').in('tool_id', toolIds).not('storage_path', 'is', null)
  const paths = (data ?? []).map((d) => d.storage_path as string)
  if (paths.length) await supabase.storage.from('cheatsheet').remove(paths)
}
