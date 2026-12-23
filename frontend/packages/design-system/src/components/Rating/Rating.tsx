import { useId } from 'react';
import type { ElementType } from 'react';

import { View } from '#internal/components/View';
import { resolveSx } from '#internal/systems/index';
import { createClassName } from '#internal/utils/classname';

import styles from './Rating.module.css';

import type { Props } from './';
import { RatingStar } from './RatingStar';

const classnameDefault = 'ui-Rating';

export const Rating = <T extends ElementType>(props: Props<T>) => {
  const {
    as = 'div',
    className,
    value,
    onChange,
    size = 'medium',
    title,
    description,
    block,
    sx,
    style,
    ...restProps
  } = props;

  const modifiers = {
    size: styles[`size-${size}`],
    block: block && styles[`is-block`],
  };

  const classname = createClassName({
    styles,
    baseName: classnameDefault,
    modifiers,
    className,
  });

  const spacingStyle = resolveSx({ sx });

  const customStyles = { ...spacingStyle, ...style };

  const name = useId();

  return (
    <View as={as} className={classname} style={customStyles} {...restProps}>
      {title && <div className={styles.title}>{title}</div>}
      <div
        className={styles.stars}
        role={onChange ? 'radiogroup' : 'img'}
        aria-label={onChange ? '별점' : '별점 ' + value + '점'}
      >
        {[1, 2, 3, 4, 5].map((score) => {
          const star = (
            <RatingStar
              key={score}
              as="span"
              aria-hidden="true"
              active={score <= value}
              half={score - 0.5 <= value && value < score}
              size={size}
            />
          );
          return onChange ? (
            <label key={score} className={styles.option}>
              <input
                type="radio"
                name={name}
                aria-label={score + '점'}
                value={score}
                checked={value === score}
                onChange={() => onChange(score)}
              />
              {star}
            </label>
          ) : (
            star
          );
        })}
      </div>
      {description && <div className={styles.description}>{description}</div>}
    </View>
  );
};

Rating.Start = RatingStar;
