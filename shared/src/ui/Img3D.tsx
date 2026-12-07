import type { CSSProperties } from 'react';

// Microsoft Fluent 3D images (MIT licence) — see shared/src/assets/3d
const files = import.meta.glob('../assets/3d/*.png', { eager: true, import: 'default' }) as Record<string, string>;
const MAP: Record<string, string> = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop()!.replace('.png', ''), v]));

export type Img3DName =
  | 'airplane' | 'auto_rickshaw' | 'automobile' | 'bank' | 'bell' | 'bicycle' | 'bus' | 'calendar' | 'cityscape' | 'coin' | 'credit_card'
  | 'delivery_truck' | 'fire' | 'fuel_pump' | 'glowing_star' | 'high_voltage' | 'hourglass_not_done' | 'identification_card' | 'laptop'
  | 'locked' | 'luggage' | 'mobile_phone' | 'money_bag' | 'motor_scooter' | 'motorcycle' | 'motorway' | 'mountain' | 'oncoming_taxi'
  | 'package' | 'page_facing_up' | 'party_popper' | 'pill' | 'pizza' | 'racing_car' | 'rocket' | 'round_pushpin' | 'shield' | 'shopping_bags'
  | 'smiling_face_with_sunglasses' | 'sparkles' | 'sport_utility_vehicle' | 'stopwatch' | 't-shirt' | 'taxi' | 'telephone_receiver'
  | 'ticket' | 'trophy' | 'world_map' | 'wrapped_gift';

/** A 3D illustration image, e.g. <Img3D name="wrapped_gift" size={48} />. */
export function Img3D({ name, size = 48, style, alt = '' }: { name: Img3DName; size?: number; style?: CSSProperties; alt?: string }) {
  return (
    <img
      src={MAP[name]}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      draggable={false}
      loading="lazy"
      style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0, display: 'block', userSelect: 'none', ...style }}
    />
  );
}

export const img3d = (name: Img3DName) => MAP[name];
