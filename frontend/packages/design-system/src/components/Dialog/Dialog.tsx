import { cloneElement, useLayoutEffect, useRef } from 'react';
import type { ElementType } from 'react';

import { View } from '#internal/components/View';
import { resolveSx } from '#internal/systems/index';
import { createClassName } from '#internal/utils/classname';

import styles from './Dialog.module.css';

import { Dim } from './Dim';
import { Container } from './Container';
import { Header } from './Header';
import { Body } from './Body';
import { Footer } from './Footer';
import { useDialogBack } from './useDialogBack';

import type { Props } from './';

const classnameDefault = 'ui-Dialog';

export const Dialog = <T extends ElementType>(props: Props<T>) => {
  const {
    as = 'div',
    className,
    children,
    size = 'medium',
    onClose,
    dismissible = false,
    dialogKey,
    sx,
    style,
    'aria-label': label,
    ...restProps
  } = props;

  const modifiers = {
    size: size && styles[`size-${size}`],
  };

  const classname = createClassName({
    styles,
    baseName: classnameDefault,
    modifiers,
    className,
  });

  const spacingStyle = resolveSx({ sx });

  const customStyles = { ...spacingStyle, ...style };

  const dialog = useRef<HTMLDialogElement>(null);
  useDialogBack(dialogKey, onClose, dismissible);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      if (!viewport) return;
      element.style.height = viewport.height + 'px';
      element.style.top = viewport.offsetTop + 'px';
    };

    if (element.showModal) element.showModal();
    else element.open = true;
    updateViewport();
    viewport?.addEventListener('resize', updateViewport);
    viewport?.addEventListener('scroll', updateViewport);
    return () => {
      viewport?.removeEventListener('resize', updateViewport);
      viewport?.removeEventListener('scroll', updateViewport);
      element.close?.();
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.modal}
      aria-label={label ?? '대화상자'}
      onCancel={(event) => {
        event.preventDefault();
        if (!dismissible) onClose();
      }}
    >
      <View as={as} className={classname} style={customStyles} {...restProps}>
        <Dim />
        {children &&
          cloneElement(children, {
            onClose,
            dismissible,
          })}
      </View>
    </dialog>
  );
};

Dialog.Container = Container;
Dialog.Header = Header;
Dialog.Body = Body;
Dialog.Footer = Footer;
