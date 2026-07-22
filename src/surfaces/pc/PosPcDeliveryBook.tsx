import React, {useMemo, useState} from 'react';
import {Bell, RefreshCw, Search, Send, Truck, X, RotateCcw, AlertTriangle} from 'lucide-react';
import type {AppNotification, DeliveryOrder, GrabExpressStatus, ToastKind} from '../../types';
import {GE_LIFECYCLE, GE_STATUS, formatCurrency} from '../../constants';
import {Button, ConfirmDialog, GeStatusPill, Modal} from '../../components/ui';
import {DriverMapMock} from '../../components/DriverMapMock';
import {PosPcCollectModal} from './PosPcCollectModal';

const DEMO_DRIVERS = [
  {driverName: 'Nguyễn Văn Hùng', driverPhone: '0977 234 561'},
  {driverName: 'Trần Quốc Bảo', driverPhone: '0983 456 789'},
  {driverName: 'Lê Minh Đức', driverPhone: '0912 678 345'},
];

const PARTNER_TABS = ['Nhà hàng tự giao', 'Đối tác Ahamove', 'Loship', 'Đối tác Grab Express'];

const FINPUT = 'h-8 rounded-md border border-slate-300 bg-white px-2.5 text-[13px] text-slate-700 outline-none focus:border-brand';

const fullAddress = (o: DeliveryOrder) =>
  [o.address.freetext, o.address.ward, o.address.district, o.address.province].filter(Boolean).join(', ');

export const PosPcDeliveryBook: React.FC<{
  orders: DeliveryOrder[];
  setOrders: React.Dispatch<React.SetStateAction<DeliveryOrder[]>>;
  notifications: AppNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  pushToast: (kind: ToastKind, title: string, desc?: string) => void;
  onOpenCheckout: (o: DeliveryOrder) => void;
}> = ({orders, setOrders, notifications, setNotifications, pushToast, onOpenCheckout}) => {
  const [geF, setGeF] = useState<GrabExpressStatus | 'all'>('all');
  const [cukcukF, setCukcukF] = useState<'all' | 'cho_giao_hang' | 'dang_giao_hang' | 'da_thanh_toan'>('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collectOrder, setCollectOrder] = useState<DeliveryOrder | null>(null);
  const [cancelOrder, setCancelOrder] = useState<DeliveryOrder | null>(null);
  const [returnOrder, setReturnOrder] = useState<DeliveryOrder | null>(null);
  const [mapOrder, setMapOrder] = useState<DeliveryOrder | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cancelReasonSelect, setCancelReasonSelect] = useState('Khách đổi ý / hủy nhận hàng');
  const [cancelReasonCustom, setCancelReasonCustom] = useState('');

  const openCancelModal = (o: DeliveryOrder) => {
    setCancelReasonSelect('Khách đổi ý / hủy nhận hàng');
    setCancelReasonCustom('');
    setCancelOrder(o);
  };

  const filtered = useMemo(
    () =>
      orders.filter((o) => {
        if (geF !== 'all' && o.geStatus !== geF) return false;
        if (cukcukF !== 'all') {
          const status = o.geStatus;
          if (cukcukF === 'cho_giao_hang') {
            const ok = !status || ['ALLOCATING', 'PENDING_PICKUP', 'PICKING_UP', 'RETURNED', 'CANCELLED'].includes(status);
            if (!ok) return false;
          } else if (cukcukF === 'dang_giao_hang') {
            const ok = (status && ['PENDING_DROP_OFF', 'IN_DELIVERY'].includes(status)) || (status === 'COMPLETED' && o.cukcukStatus !== 'da_thanh_toan');
            if (!ok) return false;
          } else if (cukcukF === 'da_thanh_toan') {
            const ok = status === 'COMPLETED' && o.cukcukStatus === 'da_thanh_toan';
            if (!ok) return false;
          }
        }
        if (q.trim()) {
          const s = q.trim().toLowerCase();
          const hay = [o.trackingNo, o.invoiceNo, o.orderNo, o.customerName].filter(Boolean).join(' ').toLowerCase();
          if (!hay.includes(s)) return false;
        }
        return true;
      }),
    [orders, geF, cukcukF, q],
  );

  const patch = (id: string, p: Partial<DeliveryOrder>) => setOrders((os) => os.map((o) => (o.id === id ? {...o, ...p} : o)));

  const reopen = (o: DeliveryOrder) => {
    patch(o.id, {cukcukStatus: 'cho_gui_doi_tac', geStatus: undefined, trackingNo: undefined});
    pushToast('info', 'Đã mở lại đơn', 'Đơn quay về Chờ gửi đối tác — gửi lại hoặc đổi đối tác.');
  };

  const simulateGeUpdate = () => {
    const target = orders.find(
      (o) => o.trackingNo && o.geStatus && GE_LIFECYCLE.includes(o.geStatus) && o.geStatus !== 'COMPLETED',
    );
    if (!target) {
      pushToast('info', 'Không có đơn đang giao vận', 'Hãy gửi một đơn sang Grab Express để mô phỏng cập nhật.');
      return;
    }
    const idx = GE_LIFECYCLE.indexOf(target.geStatus!);
    const next = GE_LIFECYCLE[Math.min(idx + 1, GE_LIFECYCLE.length - 1)];
    const autoSync: Partial<DeliveryOrder> =
      ['PICKING_UP', 'PENDING_DROP_OFF', 'IN_DELIVERY'].includes(next) && target.cukcukStatus === 'cho_giao_hang'
        ? {cukcukStatus: 'dang_giao_hang'}
        : {};
    const driverAssign: Partial<DeliveryOrder> =
      next !== 'ALLOCATING' && next !== 'PENDING_PICKUP' && !target.driverName
        ? DEMO_DRIVERS[Math.floor(Math.random() * DEMO_DRIVERS.length)]
        : {};
    patch(target.id, {geStatus: next, geStatusUpdatedAt: 'vừa xong', ...autoSync, ...driverAssign});
    const refNo = target.invoiceNo ?? target.orderNo;
    const notif: AppNotification = {
      id: 'n' + Date.now(),
      orderId: target.id,
      refNo,
      trackingNo: target.trackingNo!,
      customerName: target.customerName,
      geStatus: next,
      read: false,
      time: 'vừa xong',
    };
    setNotifications((ns) => [notif, ...ns]);
    if (next === 'COMPLETED') {
      pushToast('warning', 'Chờ thu tiền', `Đơn ${refNo} đã giao xong — mở nút Thu tiền để đóng đơn.`);
    } else {
      pushToast('info', 'Grab Express cập nhật trạng thái', `Đơn ${refNo} · ${GE_STATUS[next].label}`);
    }
  };

  const unread = notifications.filter((n) => !n.read).length;
  const sum = (fn: (o: DeliveryOrder) => number) => filtered.reduce((s, o) => s + fn(o), 0);

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Tab đối tác */}
      <div className="flex shrink-0 items-center gap-1 border-b border-slate-200 px-3 pt-2">
        {PARTNER_TABS.map((t) => {
          const active = t === 'Đối tác Grab Express';
          return (
            <button
              key={t}
              className={`relative rounded-t-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
                active ? 'text-brand' : 'text-slate-400'
              }`}
            >
              {t}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand" />}
            </button>
          );
        })}
      </div>

      {/* Bộ lọc */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2">
        <span className="text-[12px] text-slate-500">Từ</span>
        <input type="date" defaultValue="2026-07-20" className={FINPUT + ' w-[128px]'} />
        <span className="text-[12px] text-slate-500">đến</span>
        <input type="date" defaultValue="2026-07-20" className={FINPUT + ' w-[128px]'} />
        <select value={cukcukF} onChange={(e) => setCukcukF(e.target.value as any)} className={FINPUT + ' w-44'}>
          <option value="all">Tất cả trạng thái</option>
          <option value="cho_giao_hang">Chờ giao hàng</option>
          <option value="dang_giao_hang">Đang giao hàng</option>
          <option value="da_thanh_toan">Đã thanh toán</option>
        </select>
        <select value={geF} onChange={(e) => setGeF(e.target.value as GrabExpressStatus | 'all')} className={FINPUT + ' w-56'}>
          <option value="all">Tất cả trạng thái Grab Express</option>
          {(Object.keys(GE_STATUS) as GrabExpressStatus[]).map((k) => (
            <option key={k} value={k}>
              {GE_STATUS[k].label}
            </option>
          ))}
        </select>
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm Mã vận đơn, Số hóa đơn, khách hàng…"
            className={FINPUT + ' w-full pl-8'}
          />
        </div>
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={simulateGeUpdate}>
          Mô phỏng Grab Express
        </Button>
        <div className="relative">
          <Button variant="secondary" size="sm" icon={<Bell size={14} />} onClick={() => setNotifOpen((v) => !v)}>
            Thông báo
            {unread > 0 && (
              <span className="ml-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                {unread}
              </span>
            )}
          </Button>
          {notifOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setNotifOpen(false)} />
              <div className="animate-scale-up absolute right-0 top-full z-30 mt-2 w-[360px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3 text-[13px] font-semibold text-slate-800">
                  Thông báo từ Grab Express
                </div>
                <div className="max-h-[380px] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-10 text-center text-[12px] text-slate-400">
                      Chưa có thông báo. Nhấn <b>Mô phỏng Grab Express</b> để xem.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setNotifications((ns) => ns.map((x) => (x.id === n.id ? {...x, read: true} : x)));
                          setSelectedId(n.orderId);
                          setNotifOpen(false);
                        }}
                        className={`flex w-full gap-3 border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                          n.read ? '' : 'bg-brand-light/40'
                        }`}
                      >
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-light text-brand">
                          <Truck size={15} />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] leading-snug text-slate-700">
                            Đơn hàng <b>{n.refNo}</b> ({n.trackingNo}) của khách hàng <b>{n.customerName}</b> đã được Grab
                            Express cập nhật trạng thái <b>{GE_STATUS[n.geStatus].label}</b>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{n.time} · Bấm để mở đúng hóa đơn</div>
                        </div>
                        {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand" />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bảng */}
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-[1200px] text-left text-[13px]">
          <thead className="sticky top-0 z-10 bg-[#FAFAFA] text-[12px] font-semibold text-slate-600 shadow-[0_1px_0_#E9EAEB]">
            <tr>
              <th className="whitespace-nowrap px-4 py-3">Mã vận đơn / hóa đơn</th>
              <th className="whitespace-nowrap px-4 py-3">Tên khách hàng</th>
              <th className="whitespace-nowrap px-4 py-3">Giờ hẹn trả</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Phí giao hàng thu khách</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Phí giao hàng trả đối tác</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Tổng tiền</th>
              <th className="whitespace-nowrap px-3 py-3">Trạng thái Grab Express</th>
              <th className="whitespace-nowrap px-3 py-3">Thời gian</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-24 text-center">
                  <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <Truck size={22} />
                  </div>
                  <div className="text-[13px] font-semibold text-slate-700">Không có đơn phù hợp</div>
                  <div className="text-[12px] text-slate-400">Thử đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm.</div>
                </td>
              </tr>
            )}
            {filtered.map((o) => {
              const selected = selectedId === o.id;
              const canViewRoute = !!(o.geStatus && ['PENDING_PICKUP', 'PICKING_UP', 'PENDING_DROP_OFF', 'IN_DELIVERY'].includes(o.geStatus));
              const showDriverPhone = !!(o.driverPhone && o.geStatus && !['ALLOCATING', 'FAILED', 'CANCELLED'].includes(o.geStatus));

              return (
                <tr
                  key={o.id}
                  id={'row-' + o.id}
                  onClick={() => setSelectedId(o.id)}
                  onDoubleClick={() => canViewRoute && setMapOrder(o)}
                  title={canViewRoute ? 'Nhấp đúp để xem lộ trình vận chuyển' : undefined}
                  className={`align-top transition-colors ${selected ? 'bg-brand-light' : 'hover:bg-slate-50'} ${
                    canViewRoute ? 'cursor-pointer' : ''
                  }`}
                >
                  <td className="whitespace-nowrap px-4 py-2.5 font-bold text-slate-800">
                    {canViewRoute ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMapOrder(o);
                        }}
                        className="text-[#1570EF] hover:underline font-bold text-left"
                        title="Bấm để xem lộ trình"
                      >
                        {o.trackingNo}
                      </button>
                    ) : (
                      o.trackingNo ?? '—'
                    )}
                  </td>
                  <td className="max-w-[200px] px-4 py-2.5">
                    <div className="truncate font-semibold text-slate-800" title={o.customerName}>
                      {o.customerName}
                    </div>
                    <div className="line-clamp-2 text-[11.5px] leading-snug text-slate-500" title={fullAddress(o)}>
                      {fullAddress(o)}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{o.scheduledTime}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-medium text-slate-800">
                    {formatCurrency(o.shippingFeeCustomer)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-slate-500">{formatCurrency(o.shippingFeePartner)}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-black text-slate-800">
                    {formatCurrency(o.subtotal + o.shippingFeeCustomer)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex flex-col gap-1">
                      {o.geStatus ? <GeStatusPill status={o.geStatus} /> : <span className="text-[12px] text-slate-400">Chưa gửi đối tác</span>}
                      {showDriverPhone && (
                        <div className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 w-max">
                          SĐT: {o.driverPhone}
                        </div>
                      )}
                      {o.geStatus === 'CANCELLED' && o.cancelReason && (
                        <div className="text-[11px] font-medium text-red-600 bg-red-50 border border-red-200 rounded px-1.5 py-0.5 max-w-[150px] whitespace-normal leading-normal">
                          Lý do: {o.cancelReason}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-slate-500">{o.geStatusUpdatedAt ?? '—'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    <PcRowActions
                      order={o}
                      onSend={() => onOpenCheckout(o)}
                      onResend={() => reopen(o)}
                      onReturned={() => setReturnOrder(o)}
                      onCollect={() => setCollectOrder(o)}
                      onCancel={() => openCancelModal(o)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
          {filtered.length > 0 && (
            <tfoot className="sticky bottom-0 bg-[#FAFAFA] text-[13px] font-bold text-slate-800 shadow-[0_-1px_0_#E9EAEB]">
              <tr>
                <td className="px-4 py-2.5" colSpan={3}>
                  Tổng: {filtered.length} đơn
                </td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(sum((o) => o.shippingFeeCustomer))}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(sum((o) => o.shippingFeePartner))}</td>
                <td className="px-4 py-2.5 text-right">{formatCurrency(sum((o) => o.subtotal + o.shippingFeeCustomer))}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {collectOrder && (
        <PosPcCollectModal
          order={collectOrder}
          onClose={() => setCollectOrder(null)}
          onConfirm={() => {
            patch(collectOrder.id, {cukcukStatus: 'da_thanh_toan'});
            pushToast('success', 'Đã thu tiền', 'Đơn chuyển sang Đã thanh toán.');
            setCollectOrder(null);
          }}
        />
      )}

      {cancelOrder && (
        <Modal
          open
          contained
          width={460}
          onClose={() => setCancelOrder(null)}
          title={cancelOrder.geStatus === 'CANCELLED' ? "Xóa đơn giao hàng" : "Hủy đơn giao hàng"}
          footer={
            <>
              <Button variant="secondary" onClick={() => setCancelOrder(null)}>
                Hủy bỏ
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (cancelOrder.geStatus === 'CANCELLED') {
                    // Xóa hoàn toàn đơn khỏi danh sách
                    setOrders((os) => os.filter((x) => x.id !== cancelOrder.id));
                    pushToast('info', 'Đã xóa đơn giao hàng đã hủy khỏi danh sách.');
                  } else {
                    const finalReason = cancelReasonSelect === 'Khác' ? cancelReasonCustom.trim() || 'Lý do khác' : cancelReasonSelect;
                    const toGrab = ['ALLOCATING', 'PENDING_PICKUP', 'PICKING_UP'].includes(cancelOrder.geStatus ?? '');
                    
                    // Cập nhật trạng thái đơn thành CANCELLED thay vì xóa khỏi danh sách
                    setOrders((os) =>
                      os.map((x) =>
                        x.id === cancelOrder.id
                          ? {
                              ...x,
                              geStatus: 'CANCELLED',
                              cancelReason: finalReason,
                              geStatusUpdatedAt: 'vừa xong',
                            }
                          : x
                      )
                    );
                    
                    pushToast('info', 'Đã hủy đơn', toGrab ? 'Đã gửi lệnh Hủy vận đơn sang Grab Express.' : 'Đã cập nhật trạng thái đơn hủy.');
                  }
                  setCancelOrder(null);
                }}
              >
                {cancelOrder.geStatus === 'CANCELLED' ? "Xác nhận xóa" : "Xác nhận hủy"}
              </Button>
            </>
          }
        >
          {cancelOrder.geStatus === 'CANCELLED' ? (
            <div className="flex gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-danger">
                <AlertTriangle size={20} />
              </div>
              <div className="pt-0.5">
                <div className="mb-1 text-[15px] font-semibold text-text-primary">
                  Xác nhận xóa đơn giao hàng {cancelOrder.invoiceNo ?? cancelOrder.orderNo}?
                </div>
                <p className="text-[13px] leading-relaxed text-text-secondary">
                  Bạn có chắc chắn muốn xóa hẳn đơn giao hàng đã hủy này khỏi danh sách? Thao tác này không thể hoàn tác.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-danger">
                  <AlertTriangle size={20} />
                </div>
                <div className="pt-0.5">
                  <div className="mb-1 text-[15px] font-semibold text-text-primary">
                    Xác nhận hủy đơn giao hàng {cancelOrder.invoiceNo ?? cancelOrder.orderNo}?
                  </div>
                  <p className="text-[13px] leading-relaxed text-text-secondary">
                    {['ALLOCATING', 'PENDING_PICKUP', 'PICKING_UP'].includes(cancelOrder.geStatus ?? '')
                      ? 'Đơn đang ở giai đoạn còn hủy được — hệ thống sẽ gửi lệnh Hủy vận đơn sang Grab Express.'
                      : 'Hệ thống sẽ cập nhật trạng thái đơn thành Đã hủy phía CukCuk.'}
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="mb-1.5 block text-[13px] font-medium text-slate-700">
                  Lý do hủy đơn <span className="text-danger">*</span>
                </label>
                <select
                  value={cancelReasonSelect}
                  onChange={(e) => {
                    setCancelReasonSelect(e.target.value);
                    if (e.target.value !== 'Khác') {
                      setCancelReasonCustom('');
                    }
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-[13px] text-slate-700 outline-none focus:border-brand"
                >
                  <option value="Khách đổi ý / hủy nhận hàng">Khách đổi ý / hủy nhận hàng</option>
                  <option value="Sai thông tin địa chỉ / SĐT khách">Sai thông tin địa chỉ / SĐT khách</option>
                  <option value="Không tìm thấy tài xế Grab Express">Không tìm thấy tài xế Grab Express</option>
                  <option value="Hết món / lỗi nguyên liệu">Hết món / lỗi nguyên liệu</option>
                  <option value="Khác">Lý do khác...</option>
                </select>

                {cancelReasonSelect === 'Khác' && (
                  <div className="mt-3">
                    <input
                      type="text"
                      placeholder="Nhập lý do hủy khác..."
                      value={cancelReasonCustom}
                      onChange={(e) => setCancelReasonCustom(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 px-3 text-[13px] text-slate-700 outline-none focus:border-brand"
                      autoFocus
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>
      )}

      {returnOrder && (
        <Modal
          open
          contained
          width={460}
          onClose={() => setReturnOrder(null)}
          title="Đơn bị hoàn về quán"
          footer={
            <>
              <Button
                variant="danger"
                onClick={() => {
                  setOrders((os) => os.filter((x) => x.id !== returnOrder.id));
                  pushToast('info', 'Đã hủy đơn hoàn');
                  setReturnOrder(null);
                }}
              >
                Hủy đơn
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  reopen(returnOrder);
                  setReturnOrder(null);
                }}
              >
                Gửi lại
              </Button>
            </>
          }
        >
          <p className="text-[13px] leading-relaxed text-slate-600">
            Grab Express báo <b>Trả hàng</b> — món đã ra khỏi quán rồi được hoàn về (có thể đã hỏng). Vui lòng kiểm tra và
            chọn: <b>Gửi lại</b> nếu món còn tốt, hoặc <b>Hủy đơn</b>.
          </p>
        </Modal>
      )}

      {mapOrder && <DriverMapMock order={mapOrder} onClose={() => setMapOrder(null)} contained />}
    </div>
  );
};

const PcRowActions: React.FC<{
  order: DeliveryOrder;
  onSend: () => void;
  onResend: () => void;
  onReturned: () => void;
  onCollect: () => void;
  onCancel: () => void;
}> = ({order, onSend, onResend, onReturned, onCollect, onCancel}) => {
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  if (order.cukcukStatus === 'da_thanh_toan') {
    return (
      <div className="flex items-center justify-end gap-1.5 text-[12.5px] font-semibold text-green-600">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-50">✓</span> Đã thanh toán
      </div>
    );
  }

  const failed = order.geStatus === 'FAILED';
  const cancelled = order.geStatus === 'CANCELLED';
  const returned = order.geStatus === 'RETURNED';
  const readyCollect = order.geStatus === 'COMPLETED';

  return (
    <div className="flex items-center justify-end gap-1.5">
      {failed ? (
        <button onClick={stop(onResend)} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-brand px-3 text-[12.5px] font-semibold text-white hover:brightness-105">
          <Send size={13} /> Gửi lại
        </button>
      ) : returned ? (
        <button onClick={stop(onReturned)} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-brand px-3 text-[12.5px] font-semibold text-white hover:brightness-105">
          <RotateCcw size={13} /> Xử lý hoàn
        </button>
      ) : (order.cukcukStatus === 'cho_gui_doi_tac' || cancelled) ? (
        <button onClick={stop(onSend)} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#17B7C7] px-3 text-[12.5px] font-semibold text-white hover:brightness-105">
          <Truck size={14} /> Giao hàng
        </button>
      ) : readyCollect ? (
        <button onClick={stop(onCollect)} className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#F59E0B] px-3 text-[12.5px] font-semibold text-white hover:brightness-105">
          <span className="text-[13px]">$</span> Thu tiền
        </button>
      ) : null}
      <button onClick={stop(onCancel)} title="Hủy" className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-danger">
        <X size={15} />
      </button>
    </div>
  );
};
