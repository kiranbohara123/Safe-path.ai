import ngeohash from 'ngeohash';
import { SafetyCell } from './safety-cell.model';
import { invalidateCellsNear } from './cell-invalidation';

jest.mock('./safety-cell.model', () => ({SafetyCell: {updateMany: jest.fn().mockResolvedValue({})}}));

describe('safety cell cache invalidation', () => {
  beforeEach(() => jest.clearAllMocks());

  it('expires nearby derived cells after an approved report changes', async () => {
    await invalidateCellsNear(40.7128, -74.006);
    expect(SafetyCell.updateMany).toHaveBeenCalledTimes(1);
    const [filter, update] = (SafetyCell.updateMany as jest.Mock).mock.calls[0];
    expect(filter.geohash.$in).toContain(ngeohash.encode(40.7128, -74.006, 7));
    expect(update.$set.lastUpdated.getTime()).toBe(0);
  });

  it('does not query cells for malformed coordinates', async () => {
    await invalidateCellsNear(NaN, -74.006);
    await invalidateCellsNear(40.7128, 200);
    expect(SafetyCell.updateMany).not.toHaveBeenCalled();
  });
});
