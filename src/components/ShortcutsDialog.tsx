/* Daftar pintasan: satu tempat dengan penangan tombolnya, jadi menambah pintasan berarti menambah
   satu baris di sini juga. Sebelumnya pintasan hanya bisa ditemukan lewat atribut title tombol,
   yang tidak terlihat di layar sentuh dan tidak terbaca sebelum tombolnya disorot. */
const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: '→ / N', label: 'Soal berikutnya' },
  { keys: '←', label: 'Soal sebelumnya' },
  { keys: 'Spasi / P', label: 'Jeda atau lanjutkan' },
  { keys: 'F', label: 'Layar penuh' },
  { keys: 'G', label: 'Perbesar gambar' },
  { keys: 'Esc', label: 'Tutup lapisan teratas' },
  { keys: '?', label: 'Daftar pintasan ini' },
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="shortcut-dialog-title">
        <div className="dialog__title" id="shortcut-dialog-title">Pintasan papan ketik</div>
        <dl className="shortcut-list">
          {SHORTCUTS.map((item) => (
            <div className="shortcut-list__row" key={item.keys}>
              <dt>{item.keys}</dt>
              <dd>{item.label}</dd>
            </div>
          ))}
        </dl>
        <div className="dialog__actions">
          <button className="btn btn--primary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </>
  );
}
