import { toApplicationStatusChangeDto } from './application-status-dialog.utils';

describe('toApplicationStatusChangeDto', () => {
  it('returns nothing until a status is chosen', () => {
    expect(
      toApplicationStatusChangeDto({ status: null, rejectReasonCode: null, comment: 'Soon' }),
    ).toBeNull();
  });

  it('trims the comment and sends an empty one as null', () => {
    expect(
      toApplicationStatusChangeDto({
        status: 'applied',
        rejectReasonCode: null,
        comment: '  Sent CV ',
      }),
    ).toEqual({ status: 'applied', rejectReasonCode: null, comment: 'Sent CV' });
    expect(
      toApplicationStatusChangeDto({ status: 'applied', rejectReasonCode: null, comment: '  ' }),
    ).toEqual({ status: 'applied', rejectReasonCode: null, comment: null });
  });

  it('returns nothing for a rejection without a reason', () => {
    expect(
      toApplicationStatusChangeDto({ status: 'rejected', rejectReasonCode: null, comment: '' }),
    ).toBeNull();
  });

  it('keeps the reason of a rejection', () => {
    expect(
      toApplicationStatusChangeDto({
        status: 'rejected',
        rejectReasonCode: 'noResponse',
        comment: '',
      }),
    ).toEqual({ status: 'rejected', rejectReasonCode: 'noResponse', comment: null });
  });

  it('drops the reason left from a rejection when another status is chosen', () => {
    expect(
      toApplicationStatusChangeDto({
        status: 'interview',
        rejectReasonCode: 'other',
        comment: '',
      }),
    ).toEqual({ status: 'interview', rejectReasonCode: null, comment: null });
  });
});
