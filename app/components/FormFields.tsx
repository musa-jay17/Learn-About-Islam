'use client';

import { Text as UiText, LocalizedOption } from "./LanguageProvider";
export type FormField = {
  name: string;
  label: string;
  type: string;
  options: string[];
  required?: boolean;
};
export default function FormFields({
  fields,
  values,
  onChange
}: {
  fields: FormField[];
  values: Record<string, any>;
  onChange: (name: string, value: any) => void;
}) {
  return <div className="form-grid two">{fields.map(f => <div className={f.type === 'checkboxes' || f.type === 'textarea' ? 'form-wide' : ''} key={f.name}>{f.type === 'checkboxes' ? <fieldset className="form-choice-group"><legend><UiText>{f.label}</UiText></legend>{f.options.map(o => <label className="form-check" key={o}><input type="checkbox" name={f.name} value={o} checked={Array.isArray(values[f.name]) && values[f.name].includes(o)} onChange={e => onChange(f.name, e.target.checked ? [...(values[f.name] || []), o] : (values[f.name] || []).filter((v: string) => v !== o))} /><UiText>{o}</UiText></label>)}</fieldset> : <label><UiText>{f.label}</UiText><UiText>{f.required ? ' *' : ''}</UiText>{f.type === 'select' ? <select name={f.name} value={values[f.name] || ''} required={f.required} onChange={e => onChange(f.name, e.target.value)}><LocalizedOption value="">Select</LocalizedOption>{f.options.map(o => <LocalizedOption key={o}>{o}</LocalizedOption>)}</select> : f.type === 'textarea' ? <textarea dir="auto" name={f.name} rows={4} maxLength={2000} value={values[f.name] || ''} required={f.required} onChange={e => onChange(f.name, e.target.value)} /> : <input dir={['email','tel','number','date'].includes(f.type)?'ltr':'auto'} name={f.name} type={f.type} min={f.name === 'age' ? 17 : undefined} max={f.name === 'age' ? 100 : undefined} value={values[f.name] || ''} required={f.required} onChange={e => onChange(f.name, e.target.value)} />}</label>}</div>)}</div>;
}
