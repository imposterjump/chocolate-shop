import { useTranslations } from 'next-intl';
import { Ground } from '@/components/stage/ground';
import type { Ground as Name } from '@/generated/prisma/enums';

const GROUNDS: Name[] = ['PLAIN', 'RASPBERRY', 'PISTACHIO', 'SAFFRON'];

/** The only place in the admin where something moves: the owner sees what the customers will see. */
export function GroundChoice({ value, onChange }: { value: Name; onChange: (ground: Name) => void }) {
  const t = useTranslations('admin');
  return (
    <section>
      <h2 id="ground">{t('edit.ground')}</h2>
      <p className="text-muted">{t('edit.groundHint')}</p>
      <div role="radiogroup" aria-labelledby="ground" className="moods">
        {GROUNDS.map((ground) => (
          <label key={ground} data-g={ground}>
            <input
              type="radio"
              name="ground"
              className="sr-only"
              checked={ground === value}
              onChange={() => onChange(ground)}
              autoComplete="off"
            />
            <span>
              <Ground ground={ground} pitch={0.5} />
            </span>
            {t(`ground.${ground}`)}
          </label>
        ))}
      </div>
    </section>
  );
}
