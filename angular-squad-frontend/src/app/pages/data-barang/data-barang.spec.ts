import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { BarangService } from '../../services/barang.service';

import { DataBarang } from './data-barang';

describe('DataBarang', () => {
  let component: DataBarang;
  let fixture: ComponentFixture<DataBarang>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataBarang],
      providers: [
        provideRouter([]),
        {
          provide: BarangService,
          useValue: {
            getAll: () => of([
              { id: 1, kategori: 'Elektronik', namaBarang: 'Keyboard', harga: 250000, stok: 12 },
              { id: 2, kategori: 'Elektronik', namaBarang: 'Mouse', harga: 125000, stok: 0 },
              { id: 3, kategori: 'Perlengkapan Kantor', namaBarang: 'Pulpen', harga: 5000, stok: 100 },
            ]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DataBarang);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('filters table rows by category and stock availability', () => {
    const categoryFilter = fixture.nativeElement.querySelector(
      '#barang-category-filter',
    ) as HTMLSelectElement;
    categoryFilter.value = 'Elektronik';
    categoryFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const stockFilter = fixture.nativeElement.querySelector(
      '#barang-stock-filter',
    ) as HTMLSelectElement;
    stockFilter.value = 'available';
    stockFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('tbody tr') as NodeListOf<HTMLTableRowElement>;
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Keyboard');
  });
});
