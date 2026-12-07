import type { CSSProperties } from 'react';
import type { VehicleId } from '../lib/types';
import bike from '../assets/vehicles/bike.png';
import auto from '../assets/vehicles/auto.png';
import erick from '../assets/vehicles/erick.png';
import cab from '../assets/vehicles/cab.png';
import prime from '../assets/vehicles/prime.png';
import suv from '../assets/vehicles/suv.png';
import parcel from '../assets/vehicles/parcel.png';
import truck from '../assets/vehicles/truck.png';

export const VEHICLE_IMAGES: Record<VehicleId, string> = { bike, auto, erick, cab, prime, suv, parcel, truck };

const LABEL: Record<VehicleId, string> = {
  bike: 'Bike', auto: 'Auto rickshaw', erick: 'E-rickshaw', cab: 'Cab', prime: 'Cab Prime', suv: 'Cab XL SUV', parcel: 'Parcel delivery scooter', truck: 'Mini truck',
};

/**
 * 3D vehicle image (Microsoft Fluent 3D, MIT licence). Aspect ratio 3:2.
 * Replace the PNGs in shared/src/assets/vehicles with your own photos/renders any time — same file names.
 */
export function Vehicle({ kind, width = 120, decorative = true, style }: { kind: VehicleId; width?: number; decorative?: boolean; style?: CSSProperties }) {
  const h = Math.round((width * 2) / 3);
  return (
    <img
      src={VEHICLE_IMAGES[kind]}
      width={width}
      height={h}
      alt={decorative ? '' : LABEL[kind]}
      draggable={false}
      loading="lazy"
      style={{ width, height: h, objectFit: 'contain', flexShrink: 0, display: 'block', filter: 'drop-shadow(0 6px 6px rgba(30,22,56,.16))', userSelect: 'none', ...style }}
    />
  );
}
