import React, { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Edit2, Power, Save } from 'lucide-react'
import { errorMessage, saveProvider } from '@/lib/flexPass'
import type { Provider } from '@/types'
import { usd } from '@/lib/format'
import { ProviderLogo } from './ProviderLogo'
import { LoadingSpinner } from './LoadingSpinner'

interface ProviderManagementProps {
  providers: Provider[]
  canEdit: boolean
}

interface ProviderFormData {
  name: string
  logoUrl: string
  hourlyRate: string // dollars, as typed
  active: boolean
}

const EMPTY_FORM: ProviderFormData = { name: '', logoUrl: '', hourlyRate: '', active: true }

interface ProviderFormProps {
  title: string
  initial: ProviderFormData
  isSaving: boolean
  onSave: (data: ProviderFormData) => void
  onCancel: () => void
}

function ProviderForm({ title, initial, isSaving, onSave, onCancel }: ProviderFormProps) {
  const [form, setForm] = useState(initial)
  const rate = parseFloat(form.hourlyRate)
  const isValid = form.name.trim() !== '' && rate > 0

  return (
    <div className="space-y-5">
      <h3 className="font-display text-2xl font-medium tracking-[-0.01em]">{title}</h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="label">
            Provider name
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
            className="input"
            placeholder="e.g., ChatGPT"
          />
        </div>

        <div>
          <label className="label">
            Hourly rate (USD)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={form.hourlyRate}
            onChange={(e) => setForm(prev => ({ ...prev, hourlyRate: e.target.value }))}
            className="input"
            placeholder="5.00"
          />
        </div>

        <div className="md:col-span-2">
          <label className="label">
            Logo URL
          </label>
          <input
            type="url"
            value={form.logoUrl}
            onChange={(e) => setForm(prev => ({ ...prev, logoUrl: e.target.value }))}
            className="input"
            placeholder="https://example.com/logo.png"
          />
        </div>

        <label className="flex items-center gap-2.5 md:col-span-2">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm(prev => ({ ...prev, active: e.target.checked }))}
            className="h-4 w-4 accent-accent"
          />
          <span className="text-sm">Active (available to buy)</span>
        </label>
      </div>

      <div className="flex justify-end gap-3">
        <button onClick={onCancel} disabled={isSaving} className="btn-outline">
          Cancel
        </button>
        <button
          onClick={() => onSave(form)}
          disabled={!isValid || isSaving}
          className="btn-primary"
        >
          {isSaving ? <LoadingSpinner size="sm" /> : <Save className="h-4 w-4" />}
          <span>{isSaving ? 'Saving...' : 'Save to contract'}</span>
        </button>
      </div>
    </div>
  )
}

export function ProviderManagement({ providers, canEdit }: ProviderManagementProps) {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<number | 'new' | null>(null)
  const [savingId, setSavingId] = useState<number | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const save = async (id: number | 'new', data: Omit<Provider, 'id'>) => {
    try {
      setError(null)
      setSavingId(id)
      await saveProvider({ ...data, id: id === 'new' ? undefined : id })
      await queryClient.invalidateQueries(['providers'])
      setEditingId(null)
    } catch (err) {
      setError(errorMessage(err, 'Could not save the provider'))
    } finally {
      setSavingId(null)
    }
  }

  const fromForm = (form: ProviderFormData): Omit<Provider, 'id'> => ({
    name: form.name.trim(),
    logoUrl: form.logoUrl.trim(),
    hourlyRateUsdc: Math.round(parseFloat(form.hourlyRate) * 1000000),
    active: form.active,
  })

  const toForm = (provider: Provider): ProviderFormData => ({
    name: provider.name,
    logoUrl: provider.logoUrl,
    hourlyRate: (provider.hourlyRateUsdc / 1000000).toString(),
    active: provider.active,
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="h-display text-4xl">
          The <em>lineup.</em>
        </h2>
        {canEdit && (
          <button
            onClick={() => setEditingId('new')}
            disabled={editingId !== null}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Add provider</span>
          </button>
        )}
      </div>

      {error && (
        <p className="notice-error break-words">{error}</p>
      )}

      {/* Add Form */}
      {editingId === 'new' && (
        <div className="card">
          <ProviderForm
            title="Add New Provider"
            initial={EMPTY_FORM}
            isSaving={savingId === 'new'}
            onSave={(form) => save('new', fromForm(form))}
            onCancel={() => setEditingId(null)}
          />
        </div>
      )}

      {/* Providers List */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="border-b-[1.5px] border-ink">
              <tr>
                <th className="px-6 py-3.5 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                  Provider
                </th>
                <th className="px-6 py-3.5 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                  Hourly rate
                </th>
                <th className="px-6 py-3.5 text-left text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                  Status
                </th>
                {canEdit && (
                  <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y-[1.5px] divide-dashed divide-line">
              {providers.map((provider) => (
                editingId === provider.id ? (
                  <tr key={provider.id}>
                    {/* Full-width edit form, so inputs never overlap the narrow table columns */}
                    <td colSpan={4} className="bg-paper/60 px-6 py-6">
                      <ProviderForm
                        title={`Edit ${provider.name}`}
                        initial={toForm(provider)}
                        isSaving={savingId === provider.id}
                        onSave={(form) => save(provider.id, fromForm(form))}
                        onCancel={() => setEditingId(null)}
                      />
                    </td>
                  </tr>
                ) : (
                  <tr key={provider.id} className="transition-colors duration-200 hover:bg-paper/50">
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="flex items-center gap-3">
                        <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} size="sm" />
                        <div>
                          <div className="font-display text-lg font-medium leading-tight">
                            {provider.name}
                          </div>
                          <div className="font-mono text-xs text-muted">
                            ID {provider.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-6 py-4 font-mono text-sm">
                      {usd(provider.hourlyRateUsdc)}/h
                    </td>

                    <td className="whitespace-nowrap px-6 py-4">
                      <span className={`inline-flex rounded-full border-[1.5px] border-current px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                        provider.active ? 'text-forest' : 'text-danger'
                      }`}>
                        {provider.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {canEdit && (
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          {savingId === provider.id ? (
                            <LoadingSpinner size="sm" className="text-accent" />
                          ) : (
                            <>
                              <button
                                onClick={() => setEditingId(provider.id)}
                                disabled={editingId !== null}
                                className="icon-btn"
                                title="Edit"
                                aria-label={`Edit ${provider.name}`}
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => save(provider.id, { ...provider, active: !provider.active })}
                                disabled={editingId !== null}
                                className={`icon-btn ${provider.active ? 'hover:border-danger hover:text-danger' : 'hover:border-forest hover:text-forest'}`}
                                title={provider.active ? 'Deactivate' : 'Activate'}
                                aria-label={`${provider.active ? 'Deactivate' : 'Activate'} ${provider.name}`}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
