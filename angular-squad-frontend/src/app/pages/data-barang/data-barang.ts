import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Barang, BarangService, BarangWrite } from '../../services/barang.service';

type SortField = 'kategori' | 'namaBarang' | 'harga' | 'stok';
type StockFilter = 'all' | 'available' | 'outOfStock';

const EMPTY_FORM: BarangWrite = {
  kategori: '',
  namaBarang: '',
  harga: 0,
  stok: 0,
};

@Component({
  selector: 'app-data-barang',
  imports: [FormsModule, RouterLink],
  templateUrl: './data-barang.html',
})
export class DataBarang implements OnInit {
  private readonly barangService = inject(BarangService);

  protected readonly barangList = signal<Barang[]>([]);
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly isDeletingSelected = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected readonly searchTerm = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly stockFilter = signal<StockFilter>('all');
  protected readonly categories = computed(() =>
    [...new Set(this.barangList().map((barang) => barang.kategori))]
      .sort((a, b) => a.localeCompare(b, 'id')),
  );
  protected readonly selectedIds = signal<Set<number>>(new Set());
  protected readonly sortField = signal<SortField>('namaBarang');
  protected readonly sortAscending = signal(true);
  protected readonly filteredBarang = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    const category = this.categoryFilter();
    const stockFilter = this.stockFilter();
    const rows = this.barangList().filter((barang) =>
      (!query ||
        barang.kategori.toLocaleLowerCase().includes(query) ||
        barang.namaBarang.toLocaleLowerCase().includes(query) ||
        this.kodeBarang(barang.id).toLocaleLowerCase().includes(query)) &&
      (!category || barang.kategori === category) &&
      (stockFilter === 'all' ||
        (stockFilter === 'available' && barang.stok > 0) ||
        (stockFilter === 'outOfStock' && barang.stok === 0)),
    );
    const field = this.sortField();
    const direction = this.sortAscending() ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = a[field];
      const right = b[field];
      const comparison = typeof left === 'string' && typeof right === 'string'
        ? left.localeCompare(right, 'id')
        : Number(left) - Number(right);
      return comparison * direction;
    });
  });
  protected form: BarangWrite = { ...EMPTY_FORM };
  protected editingId: number | null = null;

  ngOnInit(): void {
    this.loadBarang();
  }

  protected loadBarang(): void {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    this.barangService.getAll().subscribe({
      next: (barang) => {
        this.barangList.set(barang);
        const ids = new Set(barang.map((item) => item.id));
        this.selectedIds.update((selected) => new Set([...selected].filter((id) => ids.has(id))));
        this.isLoading.set(false);
      },
      error: (error: unknown) => {
        console.error('Failed to load barang records.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal memuat master barang.'));
        this.isLoading.set(false);
      },
    });
  }

  protected saveBarang(): void {
    if (this.isSaving()) {
      return;
    }

    const request: BarangWrite = {
      kategori: this.form.kategori.trim(),
      namaBarang: this.form.namaBarang.trim(),
      harga: Number(this.form.harga),
      stok: Number(this.form.stok),
    };
    if (!request.kategori || !request.namaBarang || request.harga < 0 || request.stok < 0) {
      this.errorMessage.set('Kategori, nama barang, harga, dan stok harus diisi dengan nilai yang valid.');
      return;
    }

    this.isSaving.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    const editingId = this.editingId;
    if (editingId === null) {
      this.barangService.create(request).subscribe({
        next: () => this.finishSave('Barang berhasil ditambahkan.'),
        error: (error: unknown) => this.failSave(error),
      });
    } else {
      this.barangService.update(editingId, { id: editingId, ...request }).subscribe({
        next: () => this.finishSave('Barang berhasil diperbarui.'),
        error: (error: unknown) => this.failSave(error),
      });
    }
  }

  protected editBarang(barang: Barang): void {
    this.editingId = barang.id;
    this.form = {
      kategori: barang.kategori,
      namaBarang: barang.namaBarang,
      harga: barang.harga,
      stok: barang.stok,
    };
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  protected deleteBarang(barang: Barang): void {
    if (!window.confirm(`Hapus barang "${barang.namaBarang}"?`)) {
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.barangService.delete(barang.id).subscribe({
      next: () => {
        this.successMessage.set('Barang berhasil dihapus.');
        if (this.editingId === barang.id) {
          this.resetForm();
        }
        this.loadBarang();
      },
      error: (error: unknown) => {
        console.error('Failed to delete barang record.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal menghapus barang.'));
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
    const visibleIds = this.filteredBarang().map((barang) => barang.id);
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

  protected onSelectAllChange(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.toggleSelectAll(event.target.checked);
    }
  }

  protected onBarangSelectionChange(id: number, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.toggleSelection(id, event.target.checked);
    }
  }

  protected isAllVisibleSelected(): boolean {
    const visible = this.filteredBarang();
    return visible.length > 0 && visible.every((barang) => this.selectedIds().has(barang.id));
  }

  protected deleteSelected(): void {
    const ids = [...this.selectedIds()];
    if (ids.length === 0 || this.isDeletingSelected()) {
      return;
    }
    if (!window.confirm(`Hapus ${ids.length} barang terpilih?`)) {
      return;
    }

    this.isDeletingSelected.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.barangService.bulkDelete(ids).subscribe({
      next: ({ deletedCount }) => {
        this.selectedIds.set(new Set());
        this.successMessage.set(`${deletedCount} barang berhasil dihapus.`);
        this.isDeletingSelected.set(false);
        this.loadBarang();
      },
      error: (error: unknown) => {
        console.error('Failed to bulk delete barang records.', error);
        this.errorMessage.set(this.describeError(error, 'Gagal menghapus barang terpilih.'));
        this.isDeletingSelected.set(false);
      },
    });
  }

  protected sortBy(field: SortField): void {
    if (this.sortField() === field) {
      this.sortAscending.update((ascending) => !ascending);
      return;
    }
    this.sortField.set(field);
    this.sortAscending.set(true);
  }

  protected kodeBarang(id: number): string {
    return `BRG-${id.toString().padStart(3, '0')}`;
  }

  protected formatRupiah(value: number): string {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(value);
  }

  protected resetForm(): void {
    this.form = { ...EMPTY_FORM };
    this.editingId = null;
  }

  private finishSave(message: string): void {
    this.successMessage.set(message);
    this.resetForm();
    this.isSaving.set(false);
    this.loadBarang();
  }

  private failSave(error: unknown): void {
    console.error('Failed to save barang record.', error);
    this.errorMessage.set(this.describeError(error, 'Gagal menyimpan barang.'));
    this.isSaving.set(false);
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
