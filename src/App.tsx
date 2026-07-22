import React, {useMemo, useState} from 'react';
import {Bell, Globe, MonitorSmartphone} from 'lucide-react';
import type {
  AppNotification,
  ConnectionState,
  DeliveryOrder,
} from './types';
import {INITIAL_CONNECTION, INITIAL_ORDERS} from './data';
import {GrabExpressMark, ToastHost, useToasts} from './components/ui';
import {WebConnectSurface} from './surfaces/WebConnectSurface';
import {PosPcApp} from './surfaces/pc/PosPcApp';
import type {PcScreen} from './surfaces/pc/PosPcShell';

/** 2 nền tảng — mỗi nền tảng có design system riêng (data-surface điều khiển brand token). */
type Platform = 'web' | 'pospc';

const PLATFORMS: {id: Platform; label: string; sub: string; icon: React.ReactNode}[] = [
  {id: 'web', label: 'Web quản lý', sub: 'Ứng dụng › Grab Express', icon: <Globe size={16} />},
  {id: 'pospc', label: 'POS PC', sub: 'Order & Sổ giao hàng', icon: <MonitorSmartphone size={16} />},
];

export default function App() {
  const [platform, setPlatform] = useState<Platform>('web');
  const [pcScreen, setPcScreen] = useState<PcScreen>('orderList');
  const [connection, setConnection] = useState<ConnectionState>(INITIAL_CONNECTION);
  const [orders, setOrders] = useState<DeliveryOrder[]>(INITIAL_ORDERS);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const {toasts, push, dismiss} = useToasts();

  const unread = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  return (
    <div data-surface={platform === 'pospc' ? 'pos' : platform} className="flex h-screen flex-col overflow-hidden bg-[#f0f2f4]">
      {/* Prototype top bar — chuyển nền tảng */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border-neutral-light bg-white px-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 pr-3">
            <GrabExpressMark size={26} showText={false} />
            <div className="leading-tight">
              <div className="text-[13px] font-bold text-text-primary">
                CukCuk <span className="text-grab">×</span> Grab Express
              </div>
              <div className="text-[11px] text-text-hint">Prototype luồng tích hợp · C86574</div>
            </div>
          </div>
          {/* Bộ chuyển 2 nền tảng */}
          <nav className="flex items-center gap-1 rounded-xl bg-[#f0f2f4] p-1">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPlatform(p.id)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  platform === p.id
                    ? 'bg-white text-text-primary shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {p.icon}
                <span className="hidden sm:inline">{p.label}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <span
            className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold md:inline-flex ${
              connection.isConnected
                ? 'bg-grab-light text-grab'
                : 'bg-gray-100 text-text-secondary'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connection.isConnected ? 'bg-grab' : 'bg-gray-400'
              }`}
            />
            {connection.isConnected ? 'Đã kết nối GE' : 'Chưa kết nối GE'}
          </span>
          <button
            onClick={() => {
              setPlatform('pospc');
              setPcScreen('book');
            }}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg text-icon-neutral hover:bg-gray-100"
            title="Thông báo trạng thái Grab Express"
          >
            <Bell size={18} />
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-hidden">
        {platform === 'web' && (
          <WebConnectSurface
            connection={connection}
            setConnection={setConnection}
            orders={orders}
            pushToast={push}
          />
        )}
        {platform === 'pospc' && (
          <PosPcApp
            connection={connection}
            orders={orders}
            setOrders={setOrders}
            notifications={notifications}
            setNotifications={setNotifications}
            pushToast={push}
            pcScreen={pcScreen}
            setPcScreen={setPcScreen}
          />
        )}
      </main>

      <ToastHost toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
