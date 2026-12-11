import type { Metadata } from 'next';
import { AuthProvider } from '@/components/auth-provider';
import { FinanceAuthorizationProvider } from '@/components/finance-authorization';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { PrivacyControls } from '@/components/tracking';
import { ChatDock } from '@/components/chat-dock';
import { MusicPlayer } from '@/components/music-player';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/lora/400.css';
import '@fontsource/lora/500.css';
import '@fontsource/lora/500-italic.css';
import './globals.css';
import './readability.css';
import './editorial.css';
import './profile-music.css';
import './moon.css';
import './workspaces.css';
import './reader-center.css';
import './account-pavilion.css';
import './home-catalog.css';
import './writing-moon.css';
import './withdrawal.css';
import './reading-widgets.css';
import './icon-system.css';
import './ui-polish.css';
import './brand.css';
import './security.css';
export const metadata: Metadata = {
  title: {
    default: 'Wain Story — Chuyến hành trình qua những câu chuyện',
    template: '%s · Wain Story',
  },
  description:
    'Khám phá những câu chuyện, đọc theo cách của bạn và bắt đầu hành trình sáng tác cùng Wain Story.',
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body>
        <AuthProvider>
         <FinanceAuthorizationProvider>
          <Header />
          <main>{children}</main>
          <Footer />
          <PrivacyControls />
          <MusicPlayer />
          <ChatDock />
         </FinanceAuthorizationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
