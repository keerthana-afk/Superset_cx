import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../core/data/redux/store';

export const useThemeColors = () => {
  const primaryColor = useSelector((state: RootState) => state.themeSetting.primaryColor);
  const dataTheme = useSelector((state: RootState) => state.themeSetting.dataTheme);

  return {
    activeColor: primaryColor || '#0e5c44',
    backgroundColors: ['#ffffff'],
    currentTheme: dataTheme || 'light',
    colorScheme: 'default',
    customColor: primaryColor || '#0e5c44',
    isDark: dataTheme === 'dark',
  };
};
