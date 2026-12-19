# TrueFinace MCP server

Server MCP (stdio, JSON-RPC 2.0) yang membaca dan menulis **database yang sama**
dengan aplikasi dan hub: `server/data/db.json`. Jadi agen AI bisa melihat saldo
dan mencatat transaksi yang langsung tampil di aplikasi setelah sinkronisasi.

```
opencode / Hermes / agen lain ──stdio──▶ tools/mcp-server.mjs ──▶ server/data/db.json ◀── hub ◀── HP
```

## Menjalankan

```bash
npm run mcp
```

Perintah mentahnya (yang perlu ditulis di konfigurasi klien):

```
node --experimental-strip-types tools/mcp-server.mjs
```

Jalankan dari **direktori proyek** ini, atau pakai path absolut, misalnya:

```
node --experimental-strip-types C:\Users\Dzaha\AccioWork\2026-11-24-20-42-06\truefinace\tools\mcp-server.mjs
```

Butuh Node 22 (memakai `--experimental-strip-types` untuk mengimpor logika domain
yang sama dengan aplikasi).

## Tool yang tersedia

| Tool | Kegunaan |
|---|---|
| `finance_summary` | Total saldo, pemasukan/pengeluaran bulan ini, persen ditabung, 3 catatan otomatis |
| `list_accounts` | Daftar akun + saldo hasil hitung transaksi |
| `list_transactions` | Cari transaksi (`batas`, `cari`, `jenis`) |
| `add_transaction` | Catat transaksi: `nominal` (25000 / "25rb" / "1,5jt"), `akun`, `kategori`, `keterangan`, `tanggal` |
| `list_budgets` | Budget bulan berjalan: batas, terpakai, sisa, persen |

Contoh percakapan yang bisa dijawab agen:

- “Berapa saldo saya sekarang dan bulan ini habis berapa?”
- “Catat kopi 25 ribu dari BCA, kategori Makan.”
- “Tampilkan 10 transaksi terakhir yang ada kata ‘kopi’.”
- “Budget mana yang sudah lewat bulan ini?”

## Konfigurasi klien

### opencode

`opencode.json` di root proyek (sesuaikan dengan versi opencode-mu — format MCP
lokal memakai `type: "local"` dan `command` berupa array):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "truefinace": {
      "type": "local",
      "command": ["node", "--experimental-strip-types", "tools/mcp-server.mjs"],
      "enabled": true
    }
  }
}
```

### Klien bergaya `mcpServers` (Claude Desktop, Cursor, banyak lainnya)

```json
{
  "mcpServers": {
    "truefinace": {
      "command": "node",
      "args": ["--experimental-strip-types", "C:/Users/Dzaha/AccioWork/2026-11-24-20-42-06/truefinace/tools/mcp-server.mjs"],
      "env": { "TRUEFINACE_DATA": "C:/Users/Dzaha/AccioWork/2026-11-24-20-42-06/truefinace/server/data" }
    }
  }
}
```

`TRUEFINACE_DATA` opsional; default-nya `server/data` di direktori kerja.

### Hermes / agen lain

Selama klien mendukung **MCP stdio**, konfigurasinya sama seperti di atas:
perintah `node`, argumen `--experimental-strip-types tools/mcp-server.mjs`,
transport `stdio`, tanpa environment khusus.

## Perilaku & batasan

- Server berjalan sebagai proses anak klien; komunikasi lewat stdin/stdout, log ke stderr.
- Membaca `db.json` setiap panggilan, jadi perubahan dari HP/hub langsung terlihat.
- `add_transaction` menulis dengan kunci berkas (`.lock`) + `rename` atomik supaya tidak
  bertabrakan dengan hub.
- Kalau `db.json` belum ada, tool mengembalikan pesan agar menjalankan `npm run hub`
  atau mengekspor data dari aplikasi lebih dulu.
- Tidak ada akses jaringan, tidak ada kredensial, tidak ada telemetri. Server ini
  hanya menyentuh berkas lokal.
- Nominal selalu integer rupiah; `"25rb"`, `"1,5jt"`, `"2jt500"`, `"1.500.000"` diterima.

## Uji

```bash
node --experimental-strip-types tools/mcp-test.mjs
```

Menguji handshake `initialize`, `tools/list`, `tools/call` (ringkasan + catat
transaksi), dan memastikan tidak ada transaksi lama yang hilang.

