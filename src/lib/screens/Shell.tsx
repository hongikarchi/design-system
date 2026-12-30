/* The window every example screen stands in: the places at the left and the screen beside them. */
import type { ReactNode } from 'react';
import { AppFrame } from '../../components/app-frame/AppFrame';
import { Icon } from '../../components/icon/Icon';
import { Person } from '../../components/person/Person';
import { SideNav, SideNavGroup, SideNavItem } from '../../components/side-nav/SideNav';
import { product, type PlaceId } from './content';

/** What the parts lie on, one for a whole product. Left out, the look decides, as for an AppFrame: a product that may
    change its look says nothing. */
export type Ground = 'recessed' | 'panels';

/** How the menu and a board look on that ground. */
export const lookOn = (ground?: Ground) => ground && (ground === 'panels' ? 'framed' : 'plain');

export function Shell({
  at,
  ground,
  children,
}: {
  at: PlaceId;
  ground?: Ground;
  children: ReactNode;
}) {
  return (
    <AppFrame
      form="pc"
      ground={ground}
      skipLink="true"
      sideLabel="주 메뉴"
      side={
        <SideNav
          mark={product.mark}
          name={product.name}
          look={lookOn(ground)}
          foot={
            <Person layout="stack" role="shown" roleContent={product.me.role}>
              {product.me.name}
            </Person>
          }
        >
          <SideNavGroup aria-label="주 메뉴">
            {product.places.map((p) => (
              <SideNavItem
                key={p.id}
                href={p.href}
                icon={<Icon name={p.icon} />}
                count={p.count}
                current={p.id === at}
              >
                {p.label}
              </SideNavItem>
            ))}
          </SideNavGroup>
        </SideNav>
      }
    >
      {children}
    </AppFrame>
  );
}
