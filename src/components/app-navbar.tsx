import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, FileText, GraduationCap, HelpCircle, LogOut, MessageCircle, Users } from 'lucide-react';
import { useAuth } from '@/contexts/use-auth';

type AppNavbarProps = {
  active: 'dashboard' | 'chat' | 'rag';
  count?: number;
  onHelp?: () => void;
};

const links = [
  { key: 'dashboard', to: '/' as const, label: 'Dashboard', icon: Users },
  { key: 'chat', to: '/chat' as const, label: 'AI Assistant', icon: MessageCircle },
  { key: 'rag', to: '/rag' as const, label: 'RAG', icon: FileText },
] as const;

export function AppNavbar({ active, count, onHelp }: AppNavbarProps) {
  const auth = useAuth();
  const navigate = useNavigate();
  const user = auth.session?.user;

  if (!user) return null;

  function handleLogout() {
    auth.logout();
    void navigate({ to: '/login', replace: true });
  }

  return (
    <aside className="sidebar app-sidebar">
      <Link className="brand" to="/">
        <span className="brand-mark"><GraduationCap size={25} /></span>
        <span>Student<span className="brand-light">Hub</span><span className="brand-dot">.</span></span>
      </Link>
      <div className="workspace-box">
        <span className="workspace-icon"><GraduationCap size={18} /></span>
        <div><strong>My workspace</strong><small>Student management</small></div>
        <span className="workspace-status" />
      </div>
      <span className="nav-caption">WORKSPACE</span>
      <nav aria-label="Main navigation">
        {links.map(({ key, to, label, icon: Icon }) => (
          <Link key={key} className={`nav-item ${active === key ? 'active' : ''}`} to={to}>
            <Icon size={19} />
            <span>{label}</span>
            {key === 'dashboard' && count !== undefined && <span className="nav-count">{count}</span>}
          </Link>
        ))}
      </nav>
      <div className="sidebar-bottom">
        {onHelp && <button className="help-button" onClick={onHelp}><HelpCircle size={18} />Help & information<ArrowRight size={15} /></button>}
        <div className="workspace-profile">
          <span className="profile-avatar">{user.role === 'admin' ? 'AD' : 'ST'}</span>
          <div className="profile-copy">
            <strong title={user.name}>{user.name}</strong>
            <small title={user.email}>{user.email}</small>
            <span className={`role-badge role-${user.role}`}>{user.role.toUpperCase()}</span>
          </div>
        </div>
        <button className="help-button" onClick={handleLogout}><LogOut size={17} />Log out</button>
      </div>
    </aside>
  );
}
