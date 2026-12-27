import * as stylex from '@stylexjs/stylex';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowUpRight, BookOpen, Clapperboard, LayoutDashboard, Layers, Lightbulb, ListOrdered, ListVideo, LogOut, Menu, Moon, PenSquare, Search, ShieldCheck, Sun, Target, UserRound, UsersRound, Info, PlayCircle, X, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { HeaderSearch } from '@/components/layout/HeaderSearch';
import { InstallAppPrompt } from '@/components/layout/InstallAppPrompt';
import { BrandRule } from '@/components/layout/BrandRule';
import { navigationClass, styles, type NavigationTone } from './SiteHeader.styles';
import { useStandalone } from '@/shared/lib/pwa';
import { useAuth } from '@/features/auth/useAuth';
import { canAccessFacodiRoute } from '@/entities/facodi/access';
import { setInterfaceLanguage } from '@/i18n/config';
import { LANGUAGES } from '@/i18n/languages';
import { useTheme } from '@/shared/theme/theme';
import { MY_ROUTES, mobileTabs } from '@/shared/lib/navigation';
import { NativeSelect } from '@/components/ui/native-select';

const DESKTOP_QUERY = '(min-width: 800px)';

function LanguageSelect({ compact = false }: { compact?: boolean }) {
  const { t, i18n } = useTranslation();
  return <label {...stylex.props(styles.languageLabel)}>
    {!compact && <span>{t('common.language')}</span>}
    <NativeSelect aria-label={compact ? t('common.language') : undefined} xstyle={[styles.languageSelect, compact && styles.compactLanguageSelect]}
      value={i18n.language.split('-')[0]} onChange={event => setInterfaceLanguage(event.target.value)}>
      {LANGUAGES.map(({ code, label }) => <option key={code} value={code}>{compact ? code.toUpperCase() : label}</option>)}
    </NativeSelect>
  </label>;
}

type HeaderLink = { to: string; title: string; icon: LucideIcon; tone?: NavigationTone };

function NavigationLink({ to, title, icon: Icon, tone, desktop, onClick }: HeaderLink & { desktop?: boolean; onClick?: () => void }) {
  return <NavLink to={to} className={navigationClass(tone)} onClick={onClick}>
    <Icon size={16} {...stylex.props(styles.navIcon, desktop && styles.desktopNavIcon)} aria-hidden="true" />
    {title}
  </NavLink>;
}

/** Public navigation stays independent of account permissions and label length. */
export function SiteHeader() {
  const { t } = useTranslation();
  const { user, role, loading, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const standalone = useStandalone();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const betaDescriptionId = useId();
  const dark = theme === 'dark';
  const hasAccount = !!user && !user.is_anonymous;
  const primaryLinks: HeaderLink[] = [
    ...(hasAccount ? [{ to: MY_ROUTES.overview, title: t('nav.dashboard'), icon: LayoutDashboard, tone: 'dashboard' as const }] : []),
    { to: '/courses', title: t('nav.courses'), icon: BookOpen, tone: 'courses' },
    { to: '/units', title: t('nav.units'), icon: Layers, tone: 'units' },
    { to: '/resources', title: t('nav.resources'), icon: PlayCircle, tone: 'resources' },
    { to: '/sequences', title: t('nav.sequences'), icon: ListOrdered, tone: 'paths' },
    { to: '/prepara', title: t('nav.prepara'), icon: Target, tone: 'suggest' },
    { to: hasAccount ? '/cultura' : '/about', title: t(hasAccount ? 'culture.nav' : 'nav.about'), icon: hasAccount ? Clapperboard : Info, tone: 'project' },
    ...(!hasAccount ? [{ to: '/community', title: t('projectCommunity.nav'), icon: UsersRound, tone: 'resources' as const }] : []),
    { to: '/suggest', title: t('suggest.nav'), icon: Lightbulb, tone: 'suggest' },
  ];
  const tabDestinations = mobileTabs(hasAccount).map(tab => tab.to);
  // The phone menu skips what the tab bar already reaches.
  const menuLinks = primaryLinks.filter(link => !tabDestinations.includes(link.to));
  // Installed apps have no browser back button; offer one after in-app navigation away from an area root.
  const showBack = standalone && location.key !== 'default' && !tabDestinations.includes(location.pathname);
  const accountLinks = [
    { to: '/playlists/submit', title: t('playlistSubmit.nav'), icon: ListVideo },
    ...(canAccessFacodiRoute(role, 'editor') ? [{ to: '/editor', title: t('nav.editor'), icon: PenSquare }] : []),
    ...(role === 'admin' ? [{ to: '/admin', title: t('nav.admin'), icon: ShieldCheck }] : []),
  ];

  useEffect(() => { setOpen(false); setSearchOpen(false); }, [location]);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const closeMobile = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeMobile);
    return () => desktop.removeEventListener('change', closeMobile);
  }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const typing = !!target && (target.isContentEditable || Boolean(target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"]')));
      if (event.key === '/' && !event.isComposing && !event.repeat && !typing && !open && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === 'Escape' && searchOpen && !event.isComposing && !event.defaultPrevented) {
        setSearchOpen(false);
        searchTrigger.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, searchOpen]);

  async function logout() {
    setSigningOut(true);
    try { await signOut(); setOpen(false); }
    catch (error) { toast.error(error instanceof Error ? error.message : t('common.error')); }
    finally { setSigningOut(false); }
  }
  return <header data-site-header {...stylex.props(styles.header)}>
    <BrandRule variant="header" />
    <div {...stylex.props(styles.frame)}>
      {showBack && <Button type="button" variant="ghost" size="icon" xstyle={styles.back} aria-label={t('nav.back')} onClick={() => navigate(-1)}><ArrowLeft /></Button>}
      <Link to="/" aria-label={t('brand.home')} aria-describedby={betaDescriptionId} {...stylex.props(styles.brand)}>
        <img src="/favicon.svg" alt="" width="34" height="34" {...stylex.props(styles.emblem)} />
        <span {...stylex.props(styles.wordmark, searchOpen && styles.wordmarkWhenSearching)}>
          <span>FACODI<span aria-hidden="true" {...stylex.props(styles.brandDot)}>.</span></span>
          <span aria-hidden="true" title={t('brand.betaNotice')} {...stylex.props(styles.betaBadge)}>
            <span {...stylex.props(styles.betaMark)} />{t('brand.beta')}
          </span>
        </span>
        <span id={betaDescriptionId} hidden>{t('brand.betaNotice')}</span>
      </Link>
      {searchOpen && <div id="header-search" {...stylex.props(styles.search)}>
        <HeaderSearch autoFocus onSubmitted={() => { setSearchOpen(false); searchTrigger.current?.focus(); }} />
      </div>}
      <nav aria-label={t('nav.main')} {...stylex.props(styles.desktopNav, searchOpen && styles.desktopNavWhenSearching)}>
        {primaryLinks.map(link => <NavigationLink key={link.to} {...link} desktop />)}
      </nav>
      <div {...stylex.props(styles.controls)}>
        <Button ref={searchTrigger} type="button" variant="ghost" size="icon" aria-label={t('resourceExplorer.searchLabel')}
          title={`${t('resourceExplorer.searchLabel')} (/)`} aria-expanded={searchOpen} aria-controls="header-search" onClick={() => setSearchOpen(value => !value)}>
          {searchOpen ? <X /> : <Search />}
        </Button>
        <div {...stylex.props(styles.desktopOnly)}><LanguageSelect compact /></div>
        <Button type="button" variant="ghost" size="icon" xstyle={styles.themeButton} aria-label={t(dark ? 'nav.themeLight' : 'nav.themeDark')} title={t(dark ? 'nav.themeLight' : 'nav.themeDark')}
          onClick={() => setTheme(dark ? 'light' : 'dark')}>
          {dark ? <Sun /> : <Moon />}
        </Button>
        <div {...stylex.props(styles.desktopOnly)}>
          {!loading && (hasAccount ? <DropdownMenu>
            <DropdownMenuTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={t('footer.account')} title={t('footer.account')}><UserRound /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 overflow-y-auto">
              <DropdownMenuLabel>{t('footer.account')}</DropdownMenuLabel>
              <DropdownMenuGroup>{accountLinks.map(({ to, title, icon: Icon }) => <DropdownMenuItem key={to} asChild className="min-h-11 gap-3">
                <Link to={to} aria-current={location.pathname === to ? 'page' : undefined}><Icon className="size-4 shrink-0" aria-hidden="true" />{title}</Link>
              </DropdownMenuItem>)}</DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup><DropdownMenuItem disabled={signingOut} onSelect={event => { event.preventDefault(); void logout(); }} className="min-h-11 gap-3"><LogOut className="size-4" aria-hidden="true" />{t('nav.logout')}</DropdownMenuItem></DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu> : <Button asChild xstyle={styles.login}><Link to="/login">{t('nav.login')}<ArrowUpRight {...stylex.props(styles.loginIcon)} aria-hidden="true" /></Link></Button>)}
        </div>
        <Sheet open={open} onOpenChange={value => { setOpen(value); if (value) setSearchOpen(false); }}>
          <SheetTrigger asChild><Button type="button" variant="outline" size="icon" xstyle={searchOpen ? styles.menuButtonWhenSearching : styles.menuButton} aria-label={t('nav.menu')}><Menu /></Button></SheetTrigger>
          <SheetContent side="right" hideClose aria-describedby={undefined} className="flex h-dvh w-full flex-col gap-0 p-0 sm:max-w-sm"
            onCloseAutoFocus={event => {
              if (typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches && searchTrigger.current) {
                event.preventDefault();
                searchTrigger.current.focus();
              }
            }}>
            <div {...stylex.props(styles.sheetHeader)}>
              <SheetTitle>{t('nav.main')}</SheetTitle>
              <SheetClose asChild><Button type="button" variant="ghost" size="icon" aria-label={t('nav.close')}><X /></Button></SheetClose>
            </div>
            <div {...stylex.props(styles.sheetBody)}>
              <HeaderSearch onSubmitted={() => setOpen(false)} />
              <nav aria-label={t('nav.main')} {...stylex.props(styles.sheetNav)}>
                {menuLinks.map(link => <NavigationLink key={link.to} {...link} onClick={() => setOpen(false)} />)}
              </nav>
              {!loading && <>
                <Separator />
                {hasAccount ? <nav aria-label={t('footer.account')} {...stylex.props(styles.sheetNav)}>
                  <p {...stylex.props(styles.sheetAccountLabel)}>{t('footer.account')}</p>
                  {accountLinks.map(link => <NavigationLink key={link.to} {...link} onClick={() => setOpen(false)} />)}
                  <Button variant="outline" xstyle={styles.sheetLogout} disabled={signingOut} onClick={logout}><LogOut />{t('nav.logout')}</Button>
                </nav> : <Button asChild><Link to="/login">{t('nav.login')}<ArrowUpRight /></Link></Button>}
              </>}
              <InstallAppPrompt variant="menu" />
              <Separator />
              <div {...stylex.props(styles.sheetPreferences)}>
                <LanguageSelect />
                <Button type="button" variant="outline" size="icon" aria-label={t(dark ? 'nav.themeLight' : 'nav.themeDark')} onClick={() => setTheme(dark ? 'light' : 'dark')}>{dark ? <Sun /> : <Moon />}</Button>
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  </header>;
}
