using System.ComponentModel.DataAnnotations;
using AngularSquadBackend.Data;
using AngularSquadBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AngularSquadBackend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class TransaksiPenjualanController(AppDbContext dbContext) : ControllerBase
{
    private const decimal TarifPpn = 0.025m;

    [HttpGet]
    public async Task<ActionResult<IEnumerable<TransaksiResponse>>> GetAll(
        CancellationToken cancellationToken)
    {
        var transaksi = await dbContext.TransaksiPenjualans
            .AsNoTracking()
            .Include(item => item.Barang)
            .OrderByDescending(item => item.Tanggal)
            .ThenByDescending(item => item.Id)
            .ToListAsync(cancellationToken);

        return Ok(transaksi.Select(ToResponse));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<TransaksiResponse>> GetById(int id, CancellationToken cancellationToken)
    {
        var transaksi = await dbContext.TransaksiPenjualans
            .AsNoTracking()
            .Include(item => item.Barang)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);

        return transaksi is null ? NotFound() : Ok(ToResponse(transaksi));
    }

    [HttpPost]
    public async Task<ActionResult<TransaksiResponse>> Create(
        TransaksiRequest request,
        CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs
            .SingleOrDefaultAsync(item => item.Id == request.BarangId, cancellationToken);
        if (barang is null)
        {
            return BadRequest("Barang yang dipilih tidak ditemukan.");
        }

        var subtotal = decimal.Round(barang.Harga * request.Jumlah, 2, MidpointRounding.AwayFromZero);
        var ppn = decimal.Round(subtotal * TarifPpn, 2, MidpointRounding.AwayFromZero);
        await using var databaseTransaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var stockUpdated = await dbContext.Barangs
            .Where(item => item.Id == request.BarangId && item.Stok >= request.Jumlah)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(item => item.Stok, item => item.Stok - request.Jumlah),
                cancellationToken);
        if (stockUpdated == 0)
        {
            return Conflict($"Stok {barang.NamaBarang} tidak mencukupi untuk jumlah tersebut.");
        }

        var transaksi = new TransaksiPenjualan
        {
            NamaPelanggan = request.NamaPelanggan.Trim(),
            Tanggal = DateTime.Today,
            Barang = barang,
            BarangId = barang.Id,
            Jumlah = request.Jumlah,
            HargaSatuan = barang.Harga,
            Subtotal = subtotal,
            Ppn = ppn,
            Total = subtotal + ppn,
        };

        dbContext.TransaksiPenjualans.Add(transaksi);
        await dbContext.SaveChangesAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = transaksi.Id }, ToResponse(transaksi));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var transaksi = await dbContext.TransaksiPenjualans
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (transaksi is null)
        {
            return NotFound();
        }

        await using var databaseTransaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        await dbContext.Barangs
            .Where(item => item.Id == transaksi.BarangId)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(item => item.Stok, item => item.Stok + transaksi.Jumlah),
                cancellationToken);
        await dbContext.TransaksiPenjualans
            .Where(item => item.Id == transaksi.Id)
            .ExecuteDeleteAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("bulk-delete")]
    public async Task<IActionResult> BulkDelete(
        [FromBody] List<int>? ids,
        CancellationToken cancellationToken)
    {
        if (ids is null || ids.Count == 0 || ids.Any(id => id <= 0))
        {
            return BadRequest("Pilih setidaknya satu transaksi dengan ID yang valid.");
        }

        var uniqueIds = ids.Distinct().ToList();
        await using var databaseTransaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        var transaksi = await dbContext.TransaksiPenjualans
            .Where(item => uniqueIds.Contains(item.Id))
            .ToListAsync(cancellationToken);

        foreach (var group in transaksi.GroupBy(item => item.BarangId))
        {
            var quantity = group.Sum(item => item.Jumlah);
            await dbContext.Barangs
                .Where(barang => barang.Id == group.Key)
                .ExecuteUpdateAsync(
                    setters => setters.SetProperty(barang => barang.Stok, barang => barang.Stok + quantity),
                    cancellationToken);
        }

        await dbContext.TransaksiPenjualans
            .Where(item => uniqueIds.Contains(item.Id))
            .ExecuteDeleteAsync(cancellationToken);
        await databaseTransaction.CommitAsync(cancellationToken);

        return Ok(new { deletedCount = transaksi.Count });
    }

    private static TransaksiResponse ToResponse(TransaksiPenjualan transaksi) => new(
        transaksi.Id,
        $"TRX-{transaksi.Id:00000}",
        transaksi.NamaPelanggan,
        transaksi.Tanggal,
        transaksi.BarangId,
        transaksi.Barang.NamaBarang,
        transaksi.Jumlah,
        transaksi.HargaSatuan,
        transaksi.Subtotal,
        transaksi.Ppn,
        transaksi.Total);

    public sealed class TransaksiRequest
    {
        [Required, MaxLength(120)]
        public string NamaPelanggan { get; init; } = string.Empty;

        [Range(1, int.MaxValue)]
        public int BarangId { get; init; }

        [Range(1, int.MaxValue)]
        public int Jumlah { get; init; }
    }

    public sealed record TransaksiResponse(
        int Id,
        string KodeTransaksi,
        string NamaPelanggan,
        DateTime Tanggal,
        int BarangId,
        string NamaBarang,
        int Jumlah,
        decimal HargaSatuan,
        decimal Subtotal,
        decimal Ppn,
        decimal Total);
}
