import { useState, type ReactNode } from 'react';
import type { ImportResult, Settings as SettingsShape } from '../../engine/types';
import { getEngine, setOverlay, toast, updateSettings, useUi } from '../store';
import { Sheet } from './Sheet';

const IMPORT_MESSAGES: Record<ImportResult['code'], string> = {
  ok: 'Save imported.',
  not_a_save: 'That text is not a save from this site.',
  wrong_game: 'That save belongs to the other game.',
  too_new: 'That save is from a newer version of the game.',
  corrupt: 'That save is damaged and could not be read.',
};

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-4 border-b border-line py-2">
      <span>
        <span className="block text-sm text-ink">{label}</span>
        {hint && <span className="block text-xs text-dim">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange(v: T): void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex shrink-0 overflow-hidden rounded-theme border border-line"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-[44px] px-3 text-sm ${o.value === value ? 'bg-accent font-bold text-bg' : 'text-dim'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange(v: boolean): void;
}) {
  return (
    <Segmented
      label={label}
      value={on ? 'on' : 'off'}
      options={[
        { value: 'off', label: 'Off' },
        { value: 'on', label: 'On' },
      ]}
      onChange={(v) => onChange(v === 'on')}
    />
  );
}

/** Settings sheet. Save tools only appear while a game is running. */
export function Settings({ onClose }: { onClose?: () => void }) {
  const settings = useUi((s) => s.settings);
  const title = useUi((s) => s.bundle?.pack.title);
  const engine = getEngine();
  const [exported, setExported] = useState('');
  const [importText, setImportText] = useState('');
  const [wipeText, setWipeText] = useState('');
  const set = (patch: Partial<SettingsShape>) => updateSettings(patch);
  const close = onClose ?? (() => setOverlay(null));

  return (
    <Sheet title="Settings" onClose={close} testId="settings">
      <Row label="Sound effects" hint={settings.muted ? 'Muted. Press M to unmute.' : undefined}>
        <Switch
          label="Sound effects"
          on={settings.sound}
          onChange={(v) => set({ sound: v, muted: false })}
        />
      </Row>
      <Row label="Music">
        <Switch
          label="Music"
          on={settings.music}
          onChange={(v) => set({ music: v, muted: false })}
        />
      </Row>
      <Row label="Reduced motion" hint="No particles or shake; scenes update once per second.">
        <Switch
          label="Reduced motion"
          on={settings.reducedMotion}
          onChange={(v) => set({ reducedMotion: v })}
        />
      </Row>
      <Row label="Particles">
        <Segmented
          label="Particles"
          value={settings.particles}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'low', label: 'Low' },
            { value: 'high', label: 'High' },
          ]}
          onChange={(v) => set({ particles: v })}
        />
      </Row>
      <Row label="Scene frame rate">
        <Segmented
          label="Scene frame rate"
          value={settings.sceneFps}
          options={[
            { value: 30, label: '30' },
            { value: 60, label: '60' },
          ]}
          onChange={(v) => set({ sceneFps: v })}
        />
      </Row>
      <Row label="Number format">
        <Segmented
          label="Number format"
          value={settings.numberFormat}
          options={[
            { value: 'short', label: '1.23 M' },
            { value: 'scientific', label: '1.23e6' },
            { value: 'words', label: 'million' },
          ]}
          onChange={(v) => set({ numberFormat: v })}
        />
      </Row>
      <Row label="Confirm big spends" hint="Ask before spending most of a scarce resource.">
        <Switch
          label="Confirm big spends"
          on={settings.confirmBigSpends}
          onChange={(v) => set({ confirmBigSpends: v })}
        />
      </Row>

      {engine && title && (
        <section className="mt-6 flex flex-col gap-4">
          <h3 className="font-heading text-sm font-semibold uppercase tracking-widest text-dim">
            Save: {title}
          </h3>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              data-testid="export-save"
              onClick={() => {
                const text = engine.exportString();
                setExported(text);
                void navigator.clipboard?.writeText(text).then(
                  () => toast('Save copied to the clipboard.', 'good'),
                  () => undefined,
                );
              }}
              className="min-h-[44px] self-start rounded-theme border border-line px-4 text-sm text-ink"
            >
              Export save
            </button>
            {exported && (
              <textarea
                readOnly
                aria-label="Exported save"
                data-testid="export-text"
                value={exported}
                onFocus={(e) => e.currentTarget.select()}
                className="num h-24 w-full rounded-theme border border-line bg-bg p-2 text-xs text-ink"
              />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <textarea
              aria-label="Save text to import"
              data-testid="import-text"
              placeholder="Paste an exported save here"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              className="num h-24 w-full rounded-theme border border-line bg-bg p-2 text-xs text-ink placeholder:text-dim"
            />
            <button
              type="button"
              data-testid="import-save"
              disabled={!importText.trim()}
              onClick={() => {
                const result = engine.importString(importText);
                toast(IMPORT_MESSAGES[result.code], result.code === 'ok' ? 'good' : 'error');
                if (result.code === 'ok') {
                  setImportText('');
                  close();
                }
              }}
              className="min-h-[44px] self-start rounded-theme border border-line px-4 text-sm text-ink disabled:opacity-40"
            >
              Import save
            </button>
          </div>
          <div className="flex flex-col gap-2 rounded-theme border border-danger p-3">
            <label className="text-sm text-ink" htmlFor="wipe-confirm">
              Wipe this game&apos;s save. Type <strong>{title}</strong> to confirm. The other game
              and all prestige are kept.
            </label>
            <input
              id="wipe-confirm"
              data-testid="wipe-text"
              value={wipeText}
              onChange={(e) => setWipeText(e.target.value)}
              autoComplete="off"
              className="min-h-[44px] rounded-theme border border-line bg-bg px-3 text-sm text-ink"
            />
            <button
              type="button"
              data-testid="wipe-save"
              disabled={wipeText.trim().toLowerCase() !== title.toLowerCase()}
              onClick={() => {
                engine.wipe();
                setWipeText('');
                toast('Save wiped. A new run has started.', 'warn');
                close();
              }}
              className="min-h-[44px] self-start rounded-theme border border-danger px-4 text-sm font-bold text-danger disabled:opacity-40"
            >
              Wipe save
            </button>
          </div>
        </section>
      )}
    </Sheet>
  );
}
