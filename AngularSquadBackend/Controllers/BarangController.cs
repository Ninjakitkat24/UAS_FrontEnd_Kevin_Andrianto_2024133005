using AngularSquadBackend.Data;
using AngularSquadBackend.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AngularSquadBackend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BarangController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Barang>>> GetAll(CancellationToken cancellationToken)
    {
        return Ok(await dbContext.Barangs.AsNoTracking().ToListAsync(cancellationToken));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Barang>> GetById(int id, CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs.FindAsync([id], cancellationToken);
        return barang is null ? NotFound() : Ok(barang);
    }

    [HttpPost]
    public async Task<ActionResult<Barang>> Create(Barang barang, CancellationToken cancellationToken)
    {
        dbContext.Barangs.Add(barang);
        await dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = barang.Id }, barang);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, Barang barang, CancellationToken cancellationToken)
    {
        if (id != barang.Id)
        {
            return BadRequest("Route id must match the Barang id.");
        }

        if (!await dbContext.Barangs.AnyAsync(item => item.Id == id, cancellationToken))
        {
            return NotFound();
        }

        dbContext.Entry(barang).State = EntityState.Modified;
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var barang = await dbContext.Barangs.FindAsync([id], cancellationToken);
        if (barang is null)
        {
            return NotFound();
        }

        if (await dbContext.TransaksiPenjualans.AnyAsync(
            transaksi => transaksi.BarangId == id,
            cancellationToken))
        {
            return Conflict("Barang yang sudah digunakan dalam transaksi tidak dapat dihapus.");
        }

        dbContext.Barangs.Remove(barang);
        await dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("bulk-delete")]
    public async Task<IActionResult> BulkDelete(
        [FromBody] List<int>? ids,
        CancellationToken cancellationToken)
    {
        if (ids is null || ids.Count == 0 || ids.Any(id => id <= 0))
        {
            return BadRequest("Pilih setidaknya satu barang dengan ID yang valid.");
        }

        var uniqueIds = ids.Distinct().ToList();
        if (await dbContext.TransaksiPenjualans.AnyAsync(
            transaksi => uniqueIds.Contains(transaksi.BarangId),
            cancellationToken))
        {
            return Conflict("Sebagian barang sudah digunakan dalam transaksi dan tidak dapat dihapus.");
        }

        var deletedCount = await dbContext.Barangs
            .Where(barang => uniqueIds.Contains(barang.Id))
            .ExecuteDeleteAsync(cancellationToken);

        return Ok(new { deletedCount });
    }
}
