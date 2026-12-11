namespace AngularSquadBackend.Models;

public class TransaksiPenjualan
{
    public int Id { get; set; }

    public required string NamaPelanggan { get; set; }

    public DateTime Tanggal { get; set; }

    public int BarangId { get; set; }

    public Barang Barang { get; set; } = null!;

    public int Jumlah { get; set; }

    public decimal HargaSatuan { get; set; }

    public decimal Subtotal { get; set; }

    public decimal Ppn { get; set; }

    public decimal Total { get; set; }
}
