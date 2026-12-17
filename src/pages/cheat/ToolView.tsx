import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { deleteMedia, removeToolFiles, uploadMedia, type CheatCategory, type CheatMedia, type CheatTool } from '../../lib/cheat'
import { useProfiles } from '../../lib/profiles'
import { supabase } from '../../lib/supabase'
import { useLive } from '../../lib/useLive'

export default function ToolView() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { me, byId } = useProfiles()
  const [edit, setEdit] = useState<{ title: string; description: string; category_id: string } | null>(null)
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const { data } = useLive(['cheat_tools', 'cheat_media', 'cheat_categories'], async () => {
    const [t, m, c] = await Promise.all([
      supabase.from('cheat_tools').select('*').eq('id', id).maybeSingle(),
      supabase.from('cheat_media').select('*').eq('tool_id', id).order('created_at'),
      supabase.from('cheat_categories').select('*').order('position'),
    ])
    return { tool: t.data as CheatTool | null, media: (m.data ?? []) as CheatMedia[], categories: (c.data ?? []) as CheatCategory[] }
  }, [id])

  const paths = (data?.media ?? []).map((m) => m.storage_path).filter((p): p is string => !!p && !urls[p])
  useEffect(() => {
    if (!paths.length) return
    supabase.storage.from('cheatsheet').createSignedUrls(paths, 60 * 60 * 6).then(({ data: signed }) => {
      if (!signed) return
      setUrls((u) => ({ ...u, ...Object.fromEntries(signed.filter((s) => s.signedUrl && s.path).map((s) => [s.path as string, s.signedUrl as string])) }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paths.join(',')])

  useEffect(() => {
    if (params.get('bearbeiten') && data?.tool && !edit) setEdit({ title: data.tool.title, description: data.tool.description, category_id: data.tool.category_id })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.tool?.id])

  if (!data) return <p className="text-center py-10 animate-pulse">🧰</p>
  const { tool, media, categories } = data
  if (!tool) return <p className="text-center py-10">Werkzeug nicht gefunden. <Link to="/spickzettel" className="underline">Zurück</Link></p>
  const category = categories.find((c) => c.id === tool.category_id)
  const author = tool.created_by ? byId[tool.created_by] : null

  async function save() {
    if (!edit || !edit.title.trim()) return
    await supabase.from('cheat_tools').update({ title: edit.title.trim(), description: edit.description.trim(), category_id: edit.category_id }).eq('id', id)
    setEdit(null)
  }

  async function remove() {
    if (!confirm(`Werkzeug „${tool!.title}“ löschen?`)) return
    await removeToolFiles([id])
    await supabase.from('cheat_tools').delete().eq('id', id)
    navigate(`/spickzettel/${tool!.category_id}`)
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length || !me) return
    setUploading(true)
    setError(null)
    for (const f of Array.from(files)) {
      const err = await uploadMedia(me.household_id, id, f)
      if (err) setError(err)
    }
    setUploading(false)
    if (fileInput.current) fileInput.current.value = ''
  }

  async function addLink(e: FormEvent) {
    e.preventDefault()
    let url = link.trim()
    if (!url) return
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`
    await supabase.from('cheat_media').insert({ tool_id: id, kind: 'link', url })
    setLink('')
  }

  return (
    <div className="p-4 max-w-lg mx-auto flex flex-col gap-4">
      <Link to={`/spickzettel/${tool.category_id}`} className="text-sm text-rose-600">‹ {category?.emoji} {category?.name}</Link>

      {edit ? (
        <div className="bg-white rounded-3xl p-4 flex flex-col gap-3 shadow-sm">
          <input value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder="Titel"
            className="rounded-2xl border border-rose-200 px-4 py-3 font-semibold outline-rose-400" />
          <textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} rows={8}
            placeholder="Was genau tun wir? Schritt für Schritt …" className="rounded-2xl border border-rose-200 px-4 py-3 outline-rose-400" />
          <select value={edit.category_id} onChange={(e) => setEdit({ ...edit, category_id: e.target.value })} className="rounded-2xl border border-rose-200 px-3 py-2 bg-white">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </select>
          <div className="flex gap-2">
            <button onClick={() => setEdit(null)} className="rounded-2xl bg-rose-50 px-4 py-2">Abbrechen</button>
            <button onClick={save} className="flex-1 rounded-2xl bg-rose-500 text-white py-2 font-semibold">Speichern 💕</button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl p-5 shadow-lg shadow-rose-100 flex flex-col gap-3">
          <div className="flex gap-2 items-start">
            <h1 className="text-2xl font-bold text-rose-700 flex-1">{tool.title}</h1>
            <button onClick={() => setEdit({ title: tool.title, description: tool.description, category_id: tool.category_id })} aria-label="Bearbeiten">✏️</button>
            <button onClick={remove} aria-label="Löschen">🗑️</button>
          </div>
          {tool.description
            ? <p className="whitespace-pre-wrap text-lg leading-relaxed">{tool.description}</p>
            : <p className="text-rose-900/50">Noch keine Beschreibung. Tippt auf ✏️.</p>}
          {author && <p className="text-xs text-rose-900/40">von {author.avatar_emoji} {author.display_name}</p>}
        </div>
      )}

      {media.length > 0 && (
        <section className="flex flex-col gap-3">
          {media.map((m) => (
            <div key={m.id} className="relative">
              {m.kind === 'photo' && (urls[m.storage_path!]
                ? <img src={urls[m.storage_path!]} alt="" className="w-full rounded-3xl shadow" />
                : <div className="w-full aspect-video rounded-3xl bg-rose-100 animate-pulse" />)}
              {m.kind === 'video' && (urls[m.storage_path!]
                ? <video src={urls[m.storage_path!]} controls playsInline className="w-full rounded-3xl shadow bg-black" />
                : <div className="w-full aspect-video rounded-3xl bg-rose-100 animate-pulse" />)}
              {m.kind === 'link' && (
                <a href={m.url!} target="_blank" rel="noreferrer" className="block bg-white rounded-2xl p-3 shadow-sm text-rose-700 break-all">🔗 {m.url}</a>
              )}
              <button onClick={() => confirm('Anhang entfernen?') && deleteMedia(m)}
                className="absolute top-2 right-2 bg-white/90 rounded-full w-8 h-8 text-sm shadow" aria-label="Anhang entfernen">✕</button>
            </div>
          ))}
        </section>
      )}

      <section className="bg-white/80 rounded-3xl p-4 flex flex-col gap-3">
        <h2 className="font-semibold text-rose-700 text-sm">Anhang hinzufügen</h2>
        <input ref={fileInput} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <button onClick={() => fileInput.current?.click()} disabled={uploading}
          className="rounded-2xl bg-rose-500 text-white py-3 font-semibold disabled:opacity-50">
          {uploading ? 'Lädt hoch …' : '📷 Foto oder 🎬 Video'}
        </button>
        {error && <p className="text-sm text-rose-700">{error}</p>}
        <form onSubmit={addLink} className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="🔗 Link, z. B. YouTube"
            className="flex-1 min-w-0 rounded-2xl border border-rose-200 bg-white px-4 py-2 outline-rose-400" />
          <button className="rounded-2xl bg-rose-100 text-rose-700 px-4">＋</button>
        </form>
        <p className="text-xs text-rose-900/40">Videos bis 50 MB. Fotos werden automatisch verkleinert.</p>
      </section>
    </div>
  )
}
