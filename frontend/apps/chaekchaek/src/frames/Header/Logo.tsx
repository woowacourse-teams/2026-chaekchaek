import { Link } from 'react-router-dom';
import type { ElementType } from 'react';

import { View } from '@chaekchaek/design-system';
import { createClassName } from '@chaekchaek/design-system';

import { ROUTES } from '@/constants/routes';

import styles from './Header.module.css';

import LogoImg from './imgs/logo-img.png';

import type { LogoProps } from './Header.types';
const classnameDefault = 'frame-Header-Logo';

export const Logo = <T extends ElementType>(props: LogoProps<T>) => {
  const { as = 'h1', className, ...restProps } = props;

  const modifiers = {};

  const classname = createClassName({
    styles,
    baseName: classnameDefault,
    modifiers,
    className,
  });

  return (
    <View as={as} className={classname} {...restProps}>
      <Link to={ROUTES.INTRO}>
        <span className={styles.img}>
          <img src={LogoImg} alt="" />
        </span>
        <span className={styles.text}>책췍</span>
      </Link>
    </View>
  );
};
