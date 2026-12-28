import { Ground } from '@/components/stage/ground';
import { MovementSwitch } from '@/components/ui/movement';
import { Photo } from '@/components/ui/photo';
import type { PhotoInfo } from '@/lib/photo';

const GROUNDS = ['PLAIN', 'RASPBERRY', 'PISTACHIO', 'SAFFRON'] as const;

/** Every ground twice, as a stage and as a tile that is never live. Eight places, one WebGL canvas. */
export function Grounds({ photo }: { photo: PhotoInfo }) {
  return (
    <>
      <div className="w-full *:min-h-11">
        <MovementSwitch />
      </div>
      <div className="grid w-full grid-cols-2 gap-1 md:grid-cols-4">
        {GROUNDS.map((ground) => (
          <div key={ground} data-g={ground} className="ground-gradient relative isolate aspect-3/4 overflow-hidden">
            <Ground ground={ground} pitch={0.6} always />
            <div data-piece className="absolute inset-x-0 top-1/5 aspect-square">
              <Photo photo={photo} alt="" sizes="(width < 901px) 50vw, 25vw" />
            </div>
          </div>
        ))}
        {GROUNDS.map((ground) => (
          <div key={ground} data-g={ground} className="ground-gradient relative isolate aspect-video overflow-hidden">
            <Ground ground={ground} pitch={0.45} always={false} />
          </div>
        ))}
      </div>
    </>
  );
}
