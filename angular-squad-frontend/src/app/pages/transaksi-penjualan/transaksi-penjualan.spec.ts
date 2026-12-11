import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BarangService } from '../../services/barang.service';
import { TransaksiPenjualanService } from '../../services/transaksi-penjualan.service';
import { TransaksiPenjualanPage } from './transaksi-penjualan';

describe('TransaksiPenjualanPage', () => {
  let fixture: ComponentFixture<TransaksiPenjualanPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransaksiPenjualanPage],
      providers: [
        {
          provide: BarangService,
          useValue: {
            getAll: () => of([
              {
                id: 1,
                kategori: 'Elektronik',
                namaBarang: 'Keyboard',
                harga: 250000,
                stok: 12,
              },
            ]),
          },
        },
        {
          provide: TransaksiPenjualanService,
          useValue: { getAll: () => of([]) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TransaksiPenjualanPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('updates subtotal and VAT when a product and quantity are selected', () => {
    const category = fixture.nativeElement.querySelector(
      'select[name="kategori"]',
    ) as HTMLSelectElement;
    category.value = 'Elektronik';
    category.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const product = fixture.nativeElement.querySelector(
      'select[name="barangId"]',
    ) as HTMLSelectElement;
    product.selectedIndex = 1;
    product.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const quantity = fixture.nativeElement.querySelector(
      'input[name="jumlah"]',
    ) as HTMLInputElement;
    quantity.value = '2';
    quantity.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const summary = fixture.nativeElement.textContent as string;
    expect(summary).toContain('500.000');
    expect(summary).toContain('12.500');
    expect(summary).toContain('512.500');
  });
});
