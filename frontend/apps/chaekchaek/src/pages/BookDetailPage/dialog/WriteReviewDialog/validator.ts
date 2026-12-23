import { validateFormValuesRules } from '@/hooks/useFormValues';
import type { FormValuesRules } from '@/hooks/useFormValues';

export const CONTENT_LIMIT = 1000;
export const QUOTE_LIMIT = 500;

export type ReviewFormValues = {
  content: string;
  isSpoiler: boolean;
  quote: string;
};

const rules = {
  content: [
    { type: 'isRequired', message: '감상을 입력해 주세요.' },
    {
      type: 'maxLength',
      options: { maxLength: CONTENT_LIMIT },
      message: '감상은 1,000자까지 입력할 수 있어요.',
    },
  ],
  isSpoiler: [],
  quote: [
    {
      type: 'maxLength',
      options: { maxLength: QUOTE_LIMIT },
      message: '인용은 500자까지 입력할 수 있어요.',
    },
  ],
} satisfies FormValuesRules<ReviewFormValues>;

export const validateReview = (values: ReviewFormValues) =>
  validateFormValuesRules(
    { ...values, content: values.content.trim() ? values.content : '' },
    rules,
  );
