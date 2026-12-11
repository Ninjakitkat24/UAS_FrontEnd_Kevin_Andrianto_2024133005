import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from './api-config';

export interface TransaksiPenjualan {
  id: number;
  kodeTransaksi: string;
  namaPelanggan: string;
  tanggal: string;
  barangId: number;
  namaBarang: string;
  jumlah: number;
  hargaSatuan: number;
  subtotal: number;
  ppn: number;
  total: number;
}

export interface TransaksiWrite {
  namaPelanggan: string;
  barangId: number;
  jumlah: number;
}

@Injectable({ providedIn: 'root' })
export class TransaksiPenjualanService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${API_BASE_URL}/transaksipenjualan`;

  getAll(): Observable<TransaksiPenjualan[]> {
    return this.http.get<TransaksiPenjualan[]>(this.endpoint);
  }

  create(transaksi: TransaksiWrite): Observable<TransaksiPenjualan> {
    return this.http.post<TransaksiPenjualan>(this.endpoint, transaksi);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${id}`);
  }

  bulkDelete(ids: number[]): Observable<{ deletedCount: number }> {
    return this.http.delete<{ deletedCount: number }>(`${this.endpoint}/bulk-delete`, {
      body: ids,
    });
  }
}
