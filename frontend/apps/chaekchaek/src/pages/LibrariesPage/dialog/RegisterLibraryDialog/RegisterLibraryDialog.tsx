import { useState, type FormEvent } from 'react';
import { Button, Dialog, Field, Input } from '@chaekchaek/design-system';

import { useFormValues } from '@/hooks/useFormValues';
import { useMobile } from '@/hooks/useMobile';

import { postLibraries } from '@/services/apis/libraries/repository';
import { useExecute } from '@/services/core/useExecute';

import { track } from '@/analytics/track';

import { validateLibrary, type LibraryFormValues } from './validator';

import type { RegisterLibraryDialogProps } from './RegisterLibraryDialog.types';
import styles from './RegisterLibraryDialog.module.css';

export const RegisterLibraryDialog = ({
  onLibraryRegistered,
  onClose,
}: RegisterLibraryDialogProps) => {
  const mobile = useMobile();
  const { values, errors, onChange, onBlur, blur, isValid } = useFormValues<LibraryFormValues>({
    initialValues: { name: '' },
    validate: validateLibrary,
  });

  const [submittedName, setSubmittedName] = useState('');
  const { status, mutate: postLibrariesMutate } = useExecute({
    executeFn: postLibraries,
    onSuccess: async () => {
      track('library_register');
      await onLibraryRegistered();
      onClose();
    },
  });

  const submitting = status.status === 'loading' || status.status === 'success';
  const showError = !isValid && (blur.name || values.name.length > 0);

  const duplicate =
    status.error &&
    typeof status.error === 'object' &&
    'code' in status.error &&
    status.error.code === 'LIBRARY_NAME_ALREADY_EXISTS';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValid || submitting) return;
    setSubmittedName(values.name);
    void postLibrariesMutate({ name: values.name });
  };

  return (
    <Dialog
      onClose={onClose}
      dialogKey="create-shelf"
      dismissible={submitting}
      aria-label="새 책장 만들기"
    >
      <Dialog.Container>
        <form onSubmit={handleSubmit} className={styles.form}>
          <Dialog.Header>새 책장 만들기</Dialog.Header>
          <Dialog.Body>
            <Field>
              {!mobile && (
                <Field.Label as="label" htmlFor="name">
                  책장 이름
                </Field.Label>
              )}
              <Field.Content>
                <Input
                  id="name"
                  aria-label="책장 이름"
                  aria-invalid={showError}
                  aria-describedby={showError ? 'library-name-error' : undefined}
                  placeholder={mobile ? '책장 이름 (1-10자)' : '예: 다시 펼치고 싶은 책'}
                  value={values.name}
                  onChange={onChange}
                  onBlur={onBlur}
                  disabled={submitting}
                />
              </Field.Content>
              {showError && (
                <Field.Description id="library-name-error">
                  {errors.name.find(({ valid }) => !valid)?.message}
                </Field.Description>
              )}
              {status.status === 'error' && submittedName === values.name && (
                <Field.Description role="alert">
                  {duplicate
                    ? '같은 이름의 책장이 있어요. 다른 이름을 입력해 주세요.'
                    : '책장을 만들지 못했어요. 다시 시도해 주세요.'}
                </Field.Description>
              )}
            </Field>
          </Dialog.Body>
          <Dialog.Footer>
            <Button type="submit" block variant="primary" disabled={!isValid || submitting}>
              만들기
            </Button>
          </Dialog.Footer>
        </form>
      </Dialog.Container>
    </Dialog>
  );
};
