using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace AngularSquadBackend.Models;

public class Barang
{
    public int Id { get; set; }

    [Required, MaxLength(80)]
    public required string Kategori { get; set; }

    [Required, MaxLength(160)]
    public required string NamaBarang { get; set; }

    [Range(typeof(decimal), "0", "9999999999.99", ParseLimitsInInvariantCulture = true)]
    public decimal Harga { get; set; }

    [Range(0, int.MaxValue)]
    public int Stok { get; set; }

    [JsonIgnore]
    public ICollection<TransaksiPenjualan> TransaksiPenjualans { get; set; } = [];
}