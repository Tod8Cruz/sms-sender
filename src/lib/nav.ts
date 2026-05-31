import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Users,
  Send,
  History,
  PhoneCall,
  CreditCard,
  ShieldCheck,
  UserCog,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

/** 좌측 사이드바 메뉴. PRD §4.1 */
export const navItems: NavItem[] = [
  { label: "대시보드", href: "/dashboard", icon: LayoutDashboard },
  { label: "학생 관리", href: "/students", icon: Users },
  { label: "메세지 보내기", href: "/send", icon: Send },
  { label: "발송 내역", href: "/history", icon: History },
  { label: "발신번호 관리", href: "/sender-numbers", icon: PhoneCall },
  { label: "결제/충전", href: "/billing", icon: CreditCard },
  {
    label: "발신번호 처리",
    href: "/admin/senders",
    icon: ShieldCheck,
    adminOnly: true,
  },
  { label: "사용자 관리", href: "/admin/users", icon: UserCog, adminOnly: true },
];
