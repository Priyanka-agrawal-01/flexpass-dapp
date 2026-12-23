import React, { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Edit2, Power, Save } from 'lucide-react'
import { errorMessage, saveProvider } from '@/lib/flexPass'
import type { Provider } from '@/types'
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
    <div className="space-y-4">
      <h3 className="text-lg font-medium text-gray-900 dark:text-white">{title}</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Provider Name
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
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Hourly Rate (USD)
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
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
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

        <label className="md:col-span-2 flex items-center space-x-2">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm(prev => ({ ...prev, active: e.target.checked }))}
            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
          />
          <span className="text-sm text-gray-700 dark:text-gray-300">Active (available to buy)</span>
        </label>
      </div>

      <div className="flex justify-end space-x-3">
        <button onClick={onCancel} disabled={isSaving} className="btn-outline">
          Cancel
        </button>
        <button
          onClick={() => onSave(form)}
          disabled={!isValid || isSaving}
          className="btn-primary flex items-center space-x-2"
        >
          {isSaving ? <LoadingSpinner size="sm" /> : <Save className="w-4 h-4" />}
          <span>{isSaving ? 'Saving...' : 'Save to Contract'}</span>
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
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Provider Management
        </h2>
        {canEdit && (
          <button
            onClick={() => setEditingId('new')}
            disabled={editingId !== null}
            className="btn-primary flex items-center space-x-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add Provider</span>
          </button>
        )}
      </div>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 break-words">{error}</p>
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
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/40">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Provider
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Hourly Rate
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                {canEdit && (
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {providers.map((provider) => (
                editingId === provider.id ? (
                  <tr key={provider.id}>
                    {/* Full-width edit form, so inputs never overlap the narrow table columns */}
                    <td colSpan={4} className="px-6 py-4 bg-gray-50 dark:bg-gray-900/40">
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
                  <tr key={provider.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3">
                        <ProviderLogo name={provider.name} logoUrl={provider.logoUrl} size="sm" />
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-white">
                            {provider.name}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            ID: {provider.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      ${(provider.hourlyRateUsdc / 1000000).toFixed(2)}/hr
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        provider.active
                          ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                          : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      }`}>
                        {provider.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {canEdit && (
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-3">
                          {savingId === provider.id ? (
                            <LoadingSpinner size="sm" />
                          ) : (
                            <>
                              <button
                                onClick={() => setEditingId(provider.id)}
                                disabled={editingId !== null}
                                className="text-primary-600 hover:text-primary-900 dark:text-primary-400 dark:hover:text-primary-300 disabled:opacity-40"
                                title="Edit"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => save(provider.id, { ...provider, active: !provider.active })}
                                disabled={editingId !== null}
                                className={`${provider.active ? 'text-red-600 hover:text-red-900 dark:text-red-400' : 'text-green-600 hover:text-green-900 dark:text-green-400'} disabled:opacity-40`}
                                title={provider.active ? 'Deactivate' : 'Activate'}
                              >
                                <Power className="w-4 h-4" />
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
