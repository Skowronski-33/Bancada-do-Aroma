import { useLayoutEffect, useRef } from 'react';

// Textarea que cresce junto com o texto digitado, em vez de ter altura fixa
// com alça de redimensionar manual (resize do navegador fica desativado).
export default function TextareaAutoAjustavel({ value, onChange, ...resto }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return <textarea ref={ref} value={value} onChange={onChange} rows={1} className="textarea-auto" {...resto} />;
}
