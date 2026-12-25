using Ihi.Cbt.Application.Abstractions;
using Ihi.Cbt.Application.Common;
using Ihi.Cbt.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Ihi.Cbt.Application.MasterData;

/// <summary>
/// Engine models, part families and parts. Everyone signed in may read the
/// lists (editors need them for drop-downs); only administrators may change them.
/// Names are unique per parent, ignoring case.
/// </summary>
public sealed class MasterDataService(ICbtDbContext db, ICurrentUser currentUser)
{
    // ---------------------------------------------------------------- Engines

    public async Task<IReadOnlyList<EngineDto>> ListEnginesAsync(CancellationToken cancellationToken) =>
        await db.Engines.AsNoTracking()
            .OrderBy(e => e.Name)
            .Select(e => new EngineDto(e.Id, e.Name, e.IsEnabled))
            .ToListAsync(cancellationToken);

    public async Task<EngineDto> SaveEngineAsync(int? id, SaveEngineRequest request, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var name = Required(request.Name, "name");
        var upper = name.ToUpperInvariant();

        if (await db.Engines.AnyAsync(e => e.Name.ToUpper() == upper && e.Id != id, cancellationToken))
        {
            throw new ConflictException("An engine model with this name already exists.");
        }

        var engine = id is null
            ? db.Engines.Add(new Engine { IsEnabled = true }).Entity
            : await db.Engines.FirstOrDefaultAsync(e => e.Id == id, cancellationToken) ?? throw new NotFoundException("Engine", id);

        engine.Name = name;
        await db.SaveChangesAsync(cancellationToken);
        return new EngineDto(engine.Id, engine.Name, engine.IsEnabled);
    }

    public Task SetEngineAvailabilityAsync(int id, bool isEnabled, CancellationToken cancellationToken) =>
        SetAvailabilityAsync(db.Engines, id, "Engine", e => e.IsEnabled = isEnabled, cancellationToken);

    // ---------------------------------------------------------- Part families

    public async Task<IReadOnlyList<PartFamilyDto>> ListFamiliesAsync(int? engineId, CancellationToken cancellationToken) =>
        await db.PartFamilies.AsNoTracking()
            .Where(f => engineId == null || f.EngineId == engineId)
            .OrderBy(f => f.Engine.Name).ThenBy(f => f.Name)
            .Select(f => new PartFamilyDto(f.Id, f.Name, f.EngineId, f.Engine.Name, f.IsEnabled))
            .ToListAsync(cancellationToken);

    public async Task<PartFamilyDto> SaveFamilyAsync(int? id, SavePartFamilyRequest request, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var name = Required(request.Name, "name");
        var upper = name.ToUpperInvariant();

        var engine = await db.Engines.AsNoTracking().FirstOrDefaultAsync(e => e.Id == request.EngineId, cancellationToken)
                     ?? throw new RequestValidationException("engineId", "Select an engine model.");

        if (await db.PartFamilies.AnyAsync(f => f.EngineId == request.EngineId && f.Name.ToUpper() == upper && f.Id != id, cancellationToken))
        {
            throw new ConflictException("A part family with this name already exists for the engine.");
        }

        var family = id is null
            ? db.PartFamilies.Add(new PartFamily { IsEnabled = true }).Entity
            : await db.PartFamilies.FirstOrDefaultAsync(f => f.Id == id, cancellationToken) ?? throw new NotFoundException("Part family", id);

        family.EngineId = request.EngineId;
        family.Name = name;
        await db.SaveChangesAsync(cancellationToken);
        return new PartFamilyDto(family.Id, family.Name, family.EngineId, engine.Name, family.IsEnabled);
    }

    public Task SetFamilyAvailabilityAsync(int id, bool isEnabled, CancellationToken cancellationToken) =>
        SetAvailabilityAsync(db.PartFamilies, id, "Part family", f => f.IsEnabled = isEnabled, cancellationToken);

    // ------------------------------------------------------------------ Parts

    public async Task<IReadOnlyList<PartDto>> ListPartsAsync(int? engineId, CancellationToken cancellationToken) =>
        await db.Parts.AsNoTracking()
            .Where(p => engineId == null || p.Family.EngineId == engineId)
            .OrderBy(p => p.Family.Engine.Name).ThenBy(p => p.Family.Name).ThenBy(p => p.Name)
            .Select(p => new PartDto(p.Id, p.Name, p.FamilyId, p.Family.Name, p.Family.EngineId, p.Family.Engine.Name, p.IsEnabled))
            .ToListAsync(cancellationToken);

    public async Task<PartDto> SavePartAsync(int? id, SavePartRequest request, CancellationToken cancellationToken)
    {
        RequireAdmin();
        var name = Required(request.Name, "name");
        var upper = name.ToUpperInvariant();

        var family = await db.PartFamilies.AsNoTracking().Include(f => f.Engine)
                         .FirstOrDefaultAsync(f => f.Id == request.FamilyId, cancellationToken)
                     ?? throw new RequestValidationException("familyId", "Select a part family.");

        if (await db.Parts.AnyAsync(p => p.FamilyId == request.FamilyId && p.Name.ToUpper() == upper && p.Id != id, cancellationToken))
        {
            throw new ConflictException("A part with this name already exists in the family.");
        }

        var part = id is null
            ? db.Parts.Add(new Part { IsEnabled = true }).Entity
            : await db.Parts.FirstOrDefaultAsync(p => p.Id == id, cancellationToken) ?? throw new NotFoundException("Part", id);

        part.FamilyId = request.FamilyId;
        part.Name = name;
        await db.SaveChangesAsync(cancellationToken);
        return new PartDto(part.Id, part.Name, family.Id, family.Name, family.EngineId, family.Engine.Name, part.IsEnabled);
    }

    public Task SetPartAvailabilityAsync(int id, bool isEnabled, CancellationToken cancellationToken) =>
        SetAvailabilityAsync(db.Parts, id, "Part", p => p.IsEnabled = isEnabled, cancellationToken);

    // ---------------------------------------------------------------- Helpers

    private async Task SetAvailabilityAsync<T>(DbSet<T> set, int id, string entityName, Action<T> apply, CancellationToken cancellationToken)
        where T : class
    {
        RequireAdmin();
        var entity = await set.FindAsync([id], cancellationToken) ?? throw new NotFoundException(entityName, id);
        apply(entity);
        await db.SaveChangesAsync(cancellationToken);
    }

    private void RequireAdmin()
    {
        if (!currentUser.IsAdmin)
        {
            throw new ForbiddenException();
        }
    }

    private static string Required(string? value, string field) =>
        string.IsNullOrWhiteSpace(value)
            ? throw new RequestValidationException(field, "This field is required.")
            : value.Trim();
}
