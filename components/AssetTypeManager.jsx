'use client'

import { useState, useEffect } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { Edit, Loader2, Plus, Save, Trash2, X } from 'lucide-react'
import { useAssetTypes } from '@/lib/useAssetTypes'

const HEX_RE = /^#[0-9A-Fa-f]{6}$/

export default function AssetTypeManager({ open, onOpenChange }) {
  const { types, reload } = useAssetTypes()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ key: '', label: '', color: '#DC2626', icon: '●', is_active: true })
  const [saving, setSaving] = useState(false)
  const [deleteType, setDeleteType] = useState(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!formOpen) return
    if (editing) {
      setForm({
        key: editing.key || editing.value || '',
        label: editing.label || '',
        color: editing.color || '#6B7280',
        icon: editing.icon || '●',
        is_active: editing.is_active !== false,
      })
    } else {
      setForm({ key: '', label: '', color: '#DC2626', icon: '●', is_active: true })
    }
  }, [formOpen, editing])

  const openCreate = () => { setEditing(null); setFormOpen(true) }
  const openEdit = (type) => { setEditing(type); setFormOpen(true) }

  const validate = () => {
    const key = form.key.toLowerCase().replace(/[^a-z0-9_]/g, '').trim()
    if (!editing && !key) return 'Key wajib diisi (lowercase, tanpa spasi)'
    if (!form.label.trim()) return 'Label wajib diisi'
    if (!HEX_RE.test(form.color)) return 'Warna harus format hex valid (#RRGGBB)'
    return null
  }

  const save = async (e) => {
    e.preventDefault()
    const error = validate()
    if (error) { toast.error(error); return }
    setSaving(true)
    try {
      const payload = {
        key: form.key.toLowerCase().replace(/[^a-z0-9_]/g, '').trim(),
        label: form.label.trim(),
        color: form.color,
        icon: form.icon || '●',
        is_active: form.is_active,
      }
      const url = editing ? `/api/asset-types/${editing.id}` : '/api/asset-types'
      const res = await fetch(url, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan jenis asset')
      toast.success(editing ? 'Jenis asset diperbarui' : 'Jenis asset ditambahkan')
      await reload()
      setFormOpen(false)
      setEditing(null)
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan jenis asset')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteType) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/asset-types/${deleteType.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus jenis asset')
      toast.success('Jenis asset dihapus')
      await reload()
      setDeleteType(null)
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus jenis asset')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl bg-[#0c0c0e] border-zinc-800 text-white max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Asset Type Management</DialogTitle>
            <DialogDescription className="text-zinc-400">Kelola jenis asset, label, icon, status aktif, dan warna marker.</DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={openCreate} className="bg-red-600 hover:bg-red-700"><Plus className="w-4 h-4 mr-2" />Tambah Jenis</Button>
          </div>
          <div className="rounded-xl border border-zinc-900 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-zinc-900 hover:bg-transparent">
                  <TableHead>Key</TableHead><TableHead>Label</TableHead><TableHead>Warna</TableHead><TableHead>Icon</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {types.map(t => (
                  <TableRow key={t.id || t.value} className="border-zinc-900 hover:bg-zinc-900/40">
                    <TableCell className="font-mono text-xs text-zinc-300">{t.key || t.value}</TableCell>
                    <TableCell><Badge style={{ background: t.color }} className="border-0 text-white">{t.label}</Badge></TableCell>
                    <TableCell><div className="flex items-center gap-2"><span className="w-5 h-5 rounded-full border border-zinc-700" style={{ background: t.color }} /> <span className="font-mono text-xs text-zinc-400">{t.color}</span></div></TableCell>
                    <TableCell className="text-lg">{t.icon}</TableCell>
                    <TableCell><Badge variant={t.is_active ? 'default' : 'secondary'}>{t.is_active ? 'Aktif' : 'Nonaktif'}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(t)} className="text-zinc-400 hover:text-white"><Edit className="w-4 h-4" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleteType(t)} className="text-zinc-400 hover:text-red-400"><Trash2 className="w-4 h-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={(v) => !saving && setFormOpen(v)}>
        <DialogContent className="bg-[#0c0c0e] border-zinc-800 text-white">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Jenis Asset' : 'Tambah Jenis Asset'}</DialogTitle>
            <DialogDescription className="text-zinc-400">Key tidak dapat diubah setelah dibuat.</DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div className="space-y-2"><Label>Key *</Label><Input value={form.key} disabled={!!editing || saving} onChange={(e) => setForm(f => ({ ...f, key: e.target.value.toLowerCase().replace(/\s+/g, '_') }))} className="bg-zinc-900 border-zinc-800 font-mono" placeholder="billboard" /></div>
            <div className="space-y-2"><Label>Label *</Label><Input value={form.label} disabled={saving} onChange={(e) => setForm(f => ({ ...f, label: e.target.value }))} className="bg-zinc-900 border-zinc-800" /></div>
            <div className="grid grid-cols-[1fr_auto] gap-3 items-end"><div className="space-y-2"><Label>Color *</Label><Input value={form.color} disabled={saving} onChange={(e) => setForm(f => ({ ...f, color: e.target.value }))} className="bg-zinc-900 border-zinc-800 font-mono" /></div><Input type="color" value={HEX_RE.test(form.color) ? form.color : '#6B7280'} disabled={saving} onChange={(e) => setForm(f => ({ ...f, color: e.target.value }))} className="w-14 p-1 bg-zinc-900 border-zinc-800" /></div>
            <div className="space-y-2"><Label>Icon</Label><Input value={form.icon} disabled={saving} onChange={(e) => setForm(f => ({ ...f, icon: e.target.value.slice(0, 2) }))} className="bg-zinc-900 border-zinc-800" /></div>
            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900/60 p-3"><Label>Aktif</Label><Switch checked={form.is_active} disabled={saving} onCheckedChange={(v) => setForm(f => ({ ...f, is_active: v }))} /></div>
            <DialogFooter>
              <Button type="button" variant="ghost" disabled={saving} onClick={() => setFormOpen(false)}><X className="w-4 h-4 mr-2" />Cancel</Button>
              <Button type="submit" disabled={saving} className="bg-red-600 hover:bg-red-700">{saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteType} onOpenChange={(o) => !o && !deleting && setDeleteType(null)}>
        <AlertDialogContent className="bg-[#0c0c0e] border-zinc-800 text-white">
          <AlertDialogHeader><AlertDialogTitle>Hapus Jenis Asset?</AlertDialogTitle><AlertDialogDescription className="text-zinc-400">Jenis asset hanya bisa dihapus jika belum digunakan oleh asset manapun.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting} className="bg-zinc-900 border-zinc-800 text-white hover:bg-zinc-800">Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">{deleting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
