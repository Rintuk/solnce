import type { AmenityId, CategoryId, ExperienceId } from '@solnce/types';

import {
  BeachfrontIcon,
  BungalowIcon,
  CarIcon,
  LeafIcon,
  MaskIcon,
  OverwaterIcon,
  PlaneIcon,
  PoolIcon,
  SailboatIcon,
  ShowerIcon,
  SnowflakeIcon,
  SurfIcon,
  UtensilsIcon,
  VillaIcon,
  WifiIcon,
} from '@/components/icons';
import { colors } from '@/constants/theme';

export function CategoryIcon({ id, size = 28, mono }: { id: CategoryId; size?: number; mono?: string }) {
  switch (id) {
    case 'beachfront':
      return <BeachfrontIcon size={size} mono={mono} />;
    case 'villa':
      return <VillaIcon size={size} mono={mono} />;
    case 'bungalow':
      return <BungalowIcon size={size} mono={mono} />;
    case 'overwater':
      return <OverwaterIcon size={size} mono={mono} />;
    case 'surf':
      return <SurfIcon size={size} mono={mono} />;
    case 'pool':
      return <PoolIcon size={size} mono={mono} />;
  }
}

export function AmenityIcon({ id, size = 24 }: { id: AmenityId; size?: number }) {
  const c = colors.deepInk;
  switch (id) {
    case 'private_pool':
      return <PoolIcon size={size} />;
    case 'beach_first_line':
      return <BeachfrontIcon size={size} />;
    case 'fast_wifi':
      return <WifiIcon size={size} color={c} />;
    case 'air_conditioning':
      return <SnowflakeIcon size={size} color={c} />;
    case 'surf_rental':
      return <SurfIcon size={size} />;
    case 'outdoor_shower':
      return <ShowerIcon size={size} color={c} />;
    case 'airport_transfer':
      return <PlaneIcon size={size} color={c} />;
    case 'kitchen':
      return <UtensilsIcon size={size} color={c} />;
    case 'parking':
      return <CarIcon size={size} color={c} />;
  }
}

export function ExperienceIcon({ id, size = 24, color = colors.deepInk }: { id: ExperienceId; size?: number; color?: string }) {
  switch (id) {
    case 'surf_lessons':
      return <SurfIcon size={size} />;
    case 'yacht_trip':
      return <SailboatIcon size={size} color={color} />;
    case 'massage':
      return <LeafIcon size={size} color={color} />;
    case 'snorkeling':
      return <MaskIcon size={size} color={color} />;
  }
}
