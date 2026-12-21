import { ComponentQuantityBasis as B } from '../enums/component-quantity-basis.enum';

export const QUANTITY_LABELS: Record<B, string> = {
  [B.FIXED]: 'Фіксована кількість',
  [B.ROOM_NIGHTS]: 'Номеро-ночі',
  [B.GUESTS]: 'Гості разово',
  [B.GUEST_NIGHTS]: 'Гості × ночі',
  [B.ADULTS]: 'Дорослі разово',
  [B.CHILDREN]: 'Діти разово',
  [B.ADULT_NIGHTS]: 'Дорослі × ночі',
  [B.CHILD_NIGHTS]: 'Діти × ночі',
  [B.PER_STAY]: 'За проживання (старе правило)',
  [B.PER_GUEST]: 'На гостя разово (старе правило)',
  [B.PER_NIGHT]: 'За ніч (старе правило)',
  [B.PER_GUEST_PER_NIGHT]: 'На гостя за ніч (старе правило)',
  [B.PARENT_MULTIPLIER]: 'Множник батьківської послуги'
};

export const QUANTITY_OPTIONS = [B.FIXED, B.ROOM_NIGHTS, B.GUESTS, B.GUEST_NIGHTS,
  B.ADULTS, B.CHILDREN, B.ADULT_NIGHTS, B.CHILD_NIGHTS, B.PARENT_MULTIPLIER];
