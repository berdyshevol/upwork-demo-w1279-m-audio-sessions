'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Label, Select } from '@/components/ui/field';
import { PROVIDERS, saveByok, type Byok, type ProviderId } from '@/lib/byok';

/** Contents of the Settings dialog. Mounted fresh on each open, so it always starts from what is saved. */
export function SettingsForm({ saved, close }: { saved: Byok | null; close: () => void }) {
  const start: ProviderId = saved && saved.provider !== 'mock' ? saved.provider : 'anthropic';
  const [provider, setProvider] = useState<ProviderId>(start);
  const [apiKey, setApiKey] = useState(saved?.provider === start ? saved.apiKey : '');
  const [model, setModel] = useState<string>(saved?.provider === start ? saved.model : PROVIDERS[start].models[0]);
  const [error, setError] = useState('');
  const { label, models } = PROVIDERS[provider];

  function store(value: Byok | null) {
    try {
      saveByok(value);
      close();
    } catch {
      setError('This browser is blocking local storage, so the key could not be saved.');
    }
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => { e.preventDefault(); store({ provider, apiKey: apiKey.trim(), model }); }}
    >
      <div>
        <h2 id="settings-title" className="text-xl font-bold">Use your own key</h2>
        <p className="mt-2 text-sm text-muted">
          Sessions arrive in seconds. The key stays in this browser and goes only to the provider you pick, which bills you for the calls.
        </p>
      </div>
      <div>
        <Label htmlFor="provider">Provider</Label>
        <Select id="provider" value={provider} onChange={(e) => {
          const next = e.target.value as ProviderId;
          setProvider(next);
          setModel(PROVIDERS[next].models[0]);
          setApiKey('');
        }}>
          {Object.entries(PROVIDERS).map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
        </Select>
      </div>
      <div>
        <Label htmlFor="api-key">{label} API key</Label>
        <Input id="api-key" type="password" autoComplete="off" spellCheck={false} required pattern=".*\S.*"
          value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="model">Model</Label>
        <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
          {models.map((m, i) => <option key={m} value={m}>{i ? m : `${m} (default)`}</option>)}
        </Select>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-ember">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit">Save</Button>
        {saved && <Button variant="outline" onClick={() => store(null)}>Clear key</Button>}
        <Button variant="link" className="ml-auto" onClick={close}>Close</Button>
      </div>
    </form>
  );
}
