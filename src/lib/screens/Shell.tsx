/* The window every example screen stands in: the places at the left, in a rail on a tablet, or at the foot of a phone,
   and the screen. */
import type { ReactNode } from 'react';
import { AppFrame } from '../../components/app-frame/AppFrame';
import { Icon } from '../../components/icon/Icon';
import { Person } from '../../components/person/Person';
import { SideNav, SideNavGroup, SideNavItem } from '../../components/side-nav/SideNav';
import { TabBar } from '../../components/tab-bar/TabBar';
import { product, type PlaceId } from './content';

/** What the parts lie on, one for a whole product. Left out, the look decides, as for an AppFrame: a product that may
    change its look says nothing. */
export type Ground = 'recessed' | 'panels';

/** How the menu and a board look on that ground. */
export const lookOn = (ground?: Ground) => ground && (ground === 'panels' ? 'framed' : 'plain');

export function Shell({
  at,
  ground,
  sheet,
  opened = false,
  children,
}: {
  at: PlaceId;
  ground?: Ground;
  /** `none` where the screen lays its own boxes on the grey. */
  sheet?: 'none';
  /** On a phone something is opened or filled in: it has the window, and the places at the foot are away. */
  opened?: boolean;
  children: ReactNode;
}) {
  const places = product.places.map(({ count, ...p }) => ({ ...p, badge: count }));
  return (
    <AppFrame
      form="auto"
      rail="tablet"
      railContent={<TabBar side="left" labels="true" badge="true" selected={at} items={places} />}
      ground={ground}
      sheet={sheet}
      skipLink="true"
      sideLabel="주 메뉴"
      tabBar={!opened && <TabBar badge="true" selected={at} items={places} />}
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
