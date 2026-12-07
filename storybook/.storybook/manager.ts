import { addons } from 'storybook/manager-api';
import { datumTheme } from './theme.ts';

addons.setConfig({ theme: datumTheme });
