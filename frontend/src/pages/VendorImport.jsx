import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { vendorsApi, categoriesApi } from '../api/client'

// ── CSV template columns (must match vendor schema) ───────────────────────────
const TEMPLATE_COLUMNS = [
  'business_name', 'contact_name', 'email', 'phone', 'website',
  'city', 'state', 'serves_regions',
  'category_slug',
  'kosher_certified', 'kashrus_authority', 'chalav_yisrael', 'pas_yisrael', 'glatt',
  'mechitza_available', 'mechitza_type',
  'jewish_repertoire', 'shomer_shabbat', 'female_photographer_available',
  'notes',
]

const TEMPLATE_EXAMPLE = [
  'Goldberg Catering', 'Reb Moshe Goldberg', 'info@goldbergcatering.com', '718-555-1234', 'goldbergcatering.com',
  'Brooklyn', 'NY', 'Brooklyn|Flatbush|Queens',
  'catering',
  'TRUE', 'OU', 'TRUE', 'FALSE', 'TRUE',
  '', '',
  '', '', '',
  'Strictly glatt. Minimum 80 guests.',
]

function downloadTemplate() {
  const header = TEMPLATE_COLUMNS.join(',')
  const example = TEMPLATE_EXAMPLE.map(v => v.includes(',') ? `"${v}"` : v).join(',')
  const notes = [
    '# INSTRUCTIONS:',
    '# - category_slug: venue | catering | music | photography | videography | decoration | flowers | transportation | officiant | stationery',
    '# - Boolean fields: TRUE or FALSE (leave blank if unknown)',
    '# - serves_regions: pipe-separated, e.g. Brooklyn|Lakewood|Five Towns',
    '# - Delete this comment block before importing',
  ].join('\n')
  const csv = `${notes}\n${header}\n${example}`
  const blob = new Blob([csv], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'vendor_import_template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function parseCSV(text) {
  const lines = text
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))

  if (lines.length < 2) return []

  // Parse header
  const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))

  return lines.slice(1).map(line => {
    const values = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      if (line[i] === '"') { inQuotes = !inQuotes }
      else if (line[i] === ',' && !inQuotes) { values.push(current); current = '' }
      else { current += line[i] }
    }
    values.push(current)

    const row = {}
    header.forEach((col, i) => {
      row[col] = values[i]?.trim() || ''
    })
    return row
  })
}

function rowToVendor(row, categories) {
  const category = categories?.find(c => c.slug === row.category_slug?.toLowerCase())
  const bool = (v) => v?.toUpperCase() === 'TRUE' ? true : v?.toUpperCase() === 'FALSE' ? false : null
  return {
    business_name: row.business_name,
    contact_name: row.contact_name || null,
    email: row.email || null,
    phone: row.phone || null,
    website: row.website || null,
    city: row.city || null,
    state: row.state || null,
    serves_regions: row.serves_regions ? row.serves_regions.split('|').map(r => r.trim()) : null,
    category_id: category?.id || null,
    kosher_certified: bool(row.kosher_certified),
    kashrus_authority: row.kashrus_authority || null,
    chalav_yisrael: bool(row.chalav_yisrael),
    pas_yisrael: bool(row.pas_yisrael),
    glatt: bool(row.glatt),
    mechitza_available: bool(row.mechitza_available),
    mechitza_type: row.mechitza_type || null,
    jewish_repertoire: bool(row.jewish_repertoire),
    shomer_shabbat: bool(row.shomer_shabbat),
    female_photographer_available: bool(row.female_photographer_available),
    notes: row.notes || null,
  }
}

export default function VendorImport() {
  const fileRef = useRef()
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const [errors, setErrors] = useState([])
  const [result, setResult] = useState(null)
  const [isDragging, setIsDragging] = useState(false)

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list().then(r => r.data),
  })

  const importMutation = useMutation({
    mutationFn: (vendors) => vendorsApi.bulkCreate(vendors),
    onSuccess: (res) => setResult(res.data),
  })

  function handleFile(file) {
    if (!file) return
    setFileName(file.name)
    setResult(null)
    setErrors([])
    const reader = new FileReader()
    reader.onload = (e) => {
      const parsed = parseCSV(e.target.result)
      const errs = []
      parsed.forEach((row, i) => {
        if (!row.business_name) errs.push(`Row ${i + 2}: missing business_name`)
      })
      setErrors(errs)
      setRows(parsed)
    }
    reader.readAsText(file)
  }

  function handleDrop(e) {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  function handleImport() {
    const vendors = rows
      .filter(r => r.business_name)
      .map(r => rowToVendor(r, categories))
    importMutation.mutate(vendors)
  }

  const validCount = rows.filter(r => r.business_name).length

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/vendors" className="text-gray-400 hover:text-gray-600">← Vendors</Link>
        <div>
          <h1 className="text-2xl font-bold">Import Vendors from CSV</h1>
          <p className="text-gray-500 text-sm mt-1">Bulk-load your existing vendor list in one step</p>
        </div>
      </div>

      {/* Template download */}
      <div className="card bg-blue-50 border-blue-100 flex items-center justify-between">
        <div>
          <p className="font-medium text-blue-900">Start with our template</p>
          <p className="text-sm text-blue-700 mt-0.5">
            Download the CSV template, fill in your vendors, then upload it below.
            Supports all compliance fields (kosher, mechitza, chalav yisrael, etc.)
          </p>
        </div>
        <button onClick={downloadTemplate} className="btn-primary text-sm ml-4 whitespace-nowrap">
          ⬇ Download Template
        </button>
      </div>

      {/* Column guide */}
      <details className="card">
        <summary className="cursor-pointer font-medium text-gray-700 select-none">
          📋 Column Reference Guide
        </summary>
        <div className="mt-4 overflow-x-auto">
          <table className="text-xs w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Column</th>
                <th className="text-left px-3 py-2 font-semibold">Required</th>
                <th className="text-left px-3 py-2 font-semibold">Values / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[
                ['business_name', '✅ Yes', 'Any text'],
                ['contact_name', 'No', 'Any text'],
                ['email', 'No', 'Valid email address'],
                ['phone', 'No', 'e.g. 718-555-1234'],
                ['website', 'No', 'Domain or full URL'],
                ['city', 'No', 'e.g. Brooklyn, Lakewood'],
                ['state', 'No', 'e.g. NY, NJ'],
                ['serves_regions', 'No', 'Pipe-separated: Brooklyn|Queens|Lakewood'],
                ['category_slug', 'No', 'venue | catering | music | photography | videography | decoration | flowers | transportation | officiant | stationery'],
                ['kosher_certified', 'No', 'TRUE or FALSE'],
                ['kashrus_authority', 'No', 'OU, OK, Kof-K, Local Rabbi, etc.'],
                ['chalav_yisrael', 'No', 'TRUE or FALSE'],
                ['pas_yisrael', 'No', 'TRUE or FALSE'],
                ['glatt', 'No', 'TRUE or FALSE'],
                ['mechitza_available', 'No', 'TRUE or FALSE'],
                ['mechitza_type', 'No', 'permanent | portable | none'],
                ['jewish_repertoire', 'No', 'TRUE or FALSE (music vendors)'],
                ['shomer_shabbat', 'No', 'TRUE or FALSE'],
                ['female_photographer_available', 'No', 'TRUE or FALSE'],
                ['notes', 'No', 'Any free text'],
              ].map(([col, req, notes]) => (
                <tr key={col} className="hover:bg-gray-50">
                  <td className="px-3 py-1.5 font-mono text-blue-700">{col}</td>
                  <td className="px-3 py-1.5">{req}</td>
                  <td className="px-3 py-1.5 text-gray-600">{notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* File drop zone */}
      {!result && (
        <div
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors ${
            isDragging ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-primary-400 hover:bg-gray-50'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => handleFile(e.target.files[0])}
          />
          <div className="text-4xl mb-3">📂</div>
          {fileName ? (
            <div>
              <p className="font-medium text-gray-900">{fileName}</p>
              <p className="text-sm text-gray-500 mt-1">{rows.length} rows parsed — click to replace</p>
            </div>
          ) : (
            <div>
              <p className="font-medium text-gray-700">Drop your CSV here or click to browse</p>
              <p className="text-sm text-gray-400 mt-1">Accepts .csv files</p>
            </div>
          )}
        </div>
      )}

      {/* Errors */}
      {errors.length > 0 && (
        <div className="card bg-red-50 border-red-100">
          <p className="font-medium text-red-800 mb-2">⚠️ {errors.length} issue{errors.length !== 1 ? 's' : ''} found</p>
          <ul className="text-sm text-red-700 space-y-1">
            {errors.map((e, i) => <li key={i}>• {e}</li>)}
          </ul>
        </div>
      )}

      {/* Preview table */}
      {rows.length > 0 && !result && (
        <div className="card p-0 overflow-hidden">
          <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
            <div>
              <p className="font-medium">{validCount} vendor{validCount !== 1 ? 's' : ''} ready to import</p>
              {errors.length > 0 && <p className="text-xs text-red-600">{errors.length} rows will be skipped</p>}
            </div>
            <button
              onClick={handleImport}
              disabled={importMutation.isPending || validCount === 0}
              className="btn-primary text-sm"
            >
              {importMutation.isPending ? '⏳ Importing...' : `📥 Import ${validCount} Vendor${validCount !== 1 ? 's' : ''}`}
            </button>
          </div>
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">#</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Business Name</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Category</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">City</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Email</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Kosher</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Mechitza</th>
                  <th className="text-left px-3 py-2 font-medium text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row, i) => {
                  const hasError = !row.business_name
                  return (
                    <tr key={i} className={hasError ? 'bg-red-50' : 'hover:bg-gray-50'}>
                      <td className="px-3 py-1.5 text-gray-400">{i + 2}</td>
                      <td className="px-3 py-1.5 font-medium">{row.business_name || <span className="text-red-500">MISSING</span>}</td>
                      <td className="px-3 py-1.5 text-gray-500">{row.category_slug || '—'}</td>
                      <td className="px-3 py-1.5 text-gray-500">{row.city || '—'}</td>
                      <td className="px-3 py-1.5 text-gray-500 truncate max-w-36">{row.email || '—'}</td>
                      <td className="px-3 py-1.5">{row.kosher_certified?.toUpperCase() === 'TRUE' ? '✅' : '—'}</td>
                      <td className="px-3 py-1.5">{row.mechitza_available?.toUpperCase() === 'TRUE' ? '✅' : '—'}</td>
                      <td className="px-3 py-1.5">
                        {hasError
                          ? <span className="text-red-600 font-medium">Skip</span>
                          : <span className="text-green-700">✓ Valid</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Success */}
      {result && (
        <div className="card text-center py-12">
          <p className="text-5xl mb-4">✅</p>
          <h2 className="text-xl font-semibold mb-2">{result.created} vendors imported!</h2>
          <p className="text-gray-500 mb-6">They are now available in your vendor directory.</p>
          <div className="flex gap-3 justify-center">
            <Link to="/vendors" className="btn-primary">View Vendor Directory →</Link>
            <button
              onClick={() => { setRows([]); setFileName(''); setResult(null) }}
              className="btn-secondary"
            >
              Import Another File
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
