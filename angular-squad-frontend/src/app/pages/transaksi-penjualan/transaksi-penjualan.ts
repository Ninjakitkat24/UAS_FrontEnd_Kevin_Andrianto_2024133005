import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Barang, BarangService } from '../../services/barang.service';
import {
  TransaksiPenjualan,
  TransaksiPenjualanService,
} from '../../services/transaksi-penjualan.service';

const TARIF_PPN = 0.025;

@Component({
  selector: 'app-transaksi-penjualan',
  imports: [FormsModule],
  templateUrl: './transaksi-penjualan.html',
})
export class TransaksiPenjualanPage implements OnInit {
  private readonly barangService = inject(BarangService);
  private readonly transaksiService = inject(TransaksiPenjualanService);

  protected readonly barangList = signal<Barang[]>([]);
  protected readonly transaksiList = signal<TransaksiPenjualan[]>([]);
  protected readonly categories = computed(() =>
    [...new Set(this.barangList().filter((barang) => barang.stok > 0).map((barang) => barang.kategori))]
      .sort((a, b) => a.localeCompare(b, 'id')),
  );
  protected readonly availableBarang = computed(() =>
    this.barangList().filter(
      (barang) => barang.kategori === this.selectedCategory() && barang.stok > 0,
    ),
  );
  protected readonly selectedBarangId = signal<number | null>(null);
  protected readonly quantity = signal(1);
  protected readonly selectedBarang = computed(() =>
    this.barangList().find((barang) => barang.id === this.selectedBarangId()) ?? null,
  );
  protected readonly subtotal = computed(() =>
    (this.selectedBarang()?.harga ?? 0) * this.quantity(),
  );
  protected readonly ppn = computed(() =>
    Math.round((this.subtotal() * TARIF_PPN + Number.EPSILON) * 100) / 100,
  );
  protected readonly total = computed(() => this.subtotal() + this.ppn());
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly isDeletingSelected = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly selectedIds = signal<Set<number>>(new Set());
  protected readonly searchTerm = signal('');
  protected readonly filteredTransaksi = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    return this.transaksiList().filter((item) =>
      !query ||
      item.kodeTransaksi.toLocaleLowerCase().includes(query) ||
      item.namaPelanggan.toLocaleLowerCase().includes(query) ||
      item.namaBarang.toLocaleLowerCase().includes(query),
    );
  });
  protected form = {
    namaPelanggan: '',
    barangId: null as number | null,
    jumlah: 1,
  };
  protected readonly selectedCategory = signal('');

  ngOnInit(): void {
    this.loadData();
  }

  protected loadData(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    let remaining = 2;
    const finishLoad = (): void => {
      remaining -= 1;
      if (remaining === 0) {
        this.isLoading.set(false);
      }
    };

    this.barangService.getAll().subscribe({
      next: (barang) => {
        this.barangList.set(barang);
        finishLoad();
      },
      error: (error: unknown) => {
        console.error('Failed to load barang for sales.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal memuat master barang.'));
        finishLoad();
      },
    });
    this.transaksiService.getAll().subscribe({
      next: (transaksi) => {
        this.transaksiList.set(transaksi);
        const ids = new Set(transaksi.map((item) => item.id));
        this.selectedIds.update((selected) => new Set([...selected].filter((id) => ids.has(id))));
        finishLoad();
      },
      error: (error: unknown) => {
        console.error('Failed to load sales transactions.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal memuat transaksi penjualan.'));
        finishLoad();
      },
    });
  }

  protected selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.selectedBarangId.set(null);
    this.form = { ...this.form, barangId: null };
  }

  protected selectBarang(id: number | null): void {
    this.selectedBarangId.set(id === null ? null : Number(id));
    this.form = { ...this.form, barangId: id === null ? null : Number(id) };
  }

  protected setQuantity(quantity: number | string): void {
    const value = Number(quantity);
    this.quantity.set(value);
    this.form = { ...this.form, jumlah: value };
  }

  protected saveTransaksi(): void {
    if (this.isSaving()) {
      return;
    }

    const barang = this.selectedBarang();
    const quantity = Number(this.form.jumlah);
    const customer = this.form.namaPelanggan.trim();
    if (!customer || !barang || !Number.isInteger(quantity) || quantity <= 0) {
      this.errorMessage.set('Nama pelanggan, barang, dan jumlah yang valid wajib diisi.');
      return;
    }
    if (quantity > barang.stok) {
      this.errorMessage.set(`Stok ${barang.namaBarang} hanya tersisa ${barang.stok}.`);
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.transaksiService.create({
      namaPelanggan: customer,
      barangId: barang.id,
      jumlah: quantity,
    }).subscribe({
      next: (transaksi) => {
        this.successMessage.set(
          `Transaksi ${transaksi.kodeTransaksi} berhasil disimpan. PPN ${this.formatRupiah(transaksi.ppn)}.`,
        );
        this.form = { namaPelanggan: '', barangId: null, jumlah: 1 };
        this.selectedCategory.set('');
        this.selectedBarangId.set(null);
        this.quantity.set(1);
        this.isSaving.set(false);
        this.loadData();
      },
      error: (error: unknown) => {
        console.error('Failed to create sales transaction.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal menyimpan transaksi.'));
        this.isSaving.set(false);
      },
    });
  }

  protected toggleSelection(id: number, checked: boolean): void {
    this.selectedIds.update((selected) => {
      const next = new Set(selected);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  protected toggleSelectAll(checked: boolean): void {
    const visibleIds = this.filteredTransaksi().map((item) => item.id);
    this.selectedIds.update((selected) => {
      const next = new Set(selected);
      for (const id of visibleIds) {
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  }

  protected isAllVisibleSelected(): boolean {
    const visible = this.filteredTransaksi();
    return visible.length > 0 && visible.every((item) => this.selectedIds().has(item.id));
  }

  protected onSelectAllChange(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.toggleSelectAll(event.target.checked);
    }
  }

  protected onTransactionSelectionChange(id: number, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.toggleSelection(id, event.target.checked);
    }
  }

  protected deleteTransaksi(transaksi: TransaksiPenjualan): void {
    if (!window.confirm(`Hapus transaksi ${transaksi.kodeTransaksi}? Stok barang akan dikembalikan.`)) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.transaksiService.delete(transaksi.id).subscribe({
      next: () => {
        this.successMessage.set(`Transaksi ${transaksi.kodeTransaksi} berhasil dihapus.`);
        this.loadData();
      },
      error: (error: unknown) => {
        console.error('Failed to delete sales transaction.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal menghapus transaksi.'));
      },
    });
  }

  protected deleteSelected(): void {
    const ids = [...this.selectedIds()];
    if (ids.length === 0 || this.isDeletingSelected()) {
      return;
    }
    if (!window.confirm(`Hapus ${ids.length} transaksi terpilih? Stok barang akan dikembalikan.`)) {
      return;
    }

    this.isDeletingSelected.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.transaksiService.bulkDelete(ids).subscribe({
      next: ({ deletedCount }) => {
        this.selectedIds.set(new Set());
        this.successMessage.set(`${deletedCount} transaksi berhasil dihapus.`);
        this.isDeletingSelected.set(false);
        this.loadData();
      },
      error: (error: unknown) => {
        console.error('Failed to bulk delete sales transactions.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal menghapus transaksi terpilih.'));
        this.isDeletingSelected.set(false);
      },
    });
  }

  protected formatRupiah(value: number): string {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(value);
  }

  protected formatDate(value: string): string {
    return value.slice(0, 10);
  }

  private describeError(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      if (typeof error.error === 'string' && error.error.trim()) {
        return error.error;
      }
      if (typeof error.error?.title === 'string') {
        return error.error.title;
      }
    }
    return fallback;
  }
}
