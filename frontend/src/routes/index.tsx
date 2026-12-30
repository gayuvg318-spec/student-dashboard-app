import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDownAZ, ArrowRight, BookOpen, CalendarDays, Check, ChevronRight, ClipboardCheck, GraduationCap, Grid2X2, List, Mail, Plus, Search, StickyNote, Trash2, Users, UserPlus, X, RefreshCw, Globe, Building2, Pencil } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { studentsQuery, filterStudents, newStudentSchema, updateStudentSchema, createStudent, updateStudent, deleteStudent, initials, type Student } from '@/lib/students';
import { useAuth } from '@/contexts/use-auth';
import { AppNavbar } from '@/components/app-navbar';
import { DashboardModules } from '@/components/dashboard-modules';
import type { DashboardSection } from '@/lib/dashboard-data';

export const Route = createFileRoute('/')({
  validateSearch: z.object({ q: z.string().optional(), view: z.string().optional(), source: z.string().optional(), sort: z.string().optional() }),
  pendingComponent: () => <div className="loading-screen"><GraduationCap size={36}/><p>Loading...</p></div>,
  errorComponent: () => <div className="loading-screen"><h1>We couldn’t load the dashboard.</h1><button className="primary-button" onClick={() => window.location.reload()}>Try again</button></div>,
  notFoundComponent: () => <div className="loading-screen">Page not found.</div>,
  head: () => ({ meta: [
    { title: 'Student Hub · Student directory' },
    { name: 'description', content: 'A little organization. A lot of potential. Find and manage your student community in Student Hub.' },
    { property: 'og:title', content: 'Student Hub · Student directory' },
    { property: 'og:description', content: 'Find and manage your student community in one thoughtfully organized space.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Dashboard,
});

function StudentCard({ student, list, onDelete, onEdit, onDetails }: { student: Student; list: boolean; onDelete?: (s: Student) => void; onEdit?: (s: Student) => void; onDetails: (s: Student) => void }) {
  const tone = ['mint','lavender','peach','blue'][student.name.charCodeAt(0) % 4] ?? 'mint';
  return <article className={`student-card ${list ? 'list-card' : ''}`}>
    <div className="card-heading"><span className={`student-avatar avatar-${tone}`}>{initials(student.name)}</span><span className={`source-badge ${student.source === 'local' ? 'added' : ''}`}><span/>{student.source === 'local' ? 'Added' : 'API student'}</span>{onDelete && <button className="delete-button" aria-label={`Delete ${student.name}`} onClick={() => onDelete(student)}><Trash2 size={16}/></button>}</div>
    <div className="student-identity"><h3>{student.name}</h3><p>Student ID: {student.id}</p></div>
    <div className="student-contact"><p><Mail size={14}/><span title={student.email}>{student.email.toLowerCase()}</span></p><p><Building2 size={14}/><span>{student.department}</span></p><p><GraduationCap size={14}/><span>Year {student.year}</span></p></div>
    <div className="card-footer"><span>STUDENT PROFILE</span><div>{onEdit && <button onClick={() => onEdit(student)} aria-label={`Edit ${student.name}`}><Pencil size={14}/>Edit</button>}<button onClick={() => onDetails(student)} aria-label={`View profile for ${student.name}`}>View profile<ArrowRight size={14}/></button></div></div>
  </article>;
}
function Footer() { return <footer className="page-footer"><span>© {new Date().getFullYear()} Student Hub. A place for every student.</span><span>Made for a more connected community <span className="footer-dot"/></span></footer>; }
function Dashboard() {
  const auth = useAuth();
  const navigate = Route.useNavigate();
  const { data, refetch, isFetching, isPending } = useQuery({
    ...studentsQuery,
    enabled: auth.ready && Boolean(auth.session),
  });
  const queryClient = useQueryClient();
  const search = Route.useSearch();
  const [section, setSection] = useState<DashboardSection>('students');
  const [addedIds, setAddedIds] = useState<number[]>([]);
  const [addOpen, setAddOpen] = useState(false); const [helpOpen, setHelpOpen] = useState(false);
  const [deleting, setDeleting] = useState<Student | null>(null); const [detail, setDetail] = useState<Student | null>(null); const [editing, setEditing] = useState<Student | null>(null);
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [department, setDepartment] = useState(''); const [year, setYear] = useState('1');
  const [errors, setErrors] = useState<{ name?: string; email?: string; department?: string; year?: string }>({});
  const [formError, setFormError] = useState(''); const [deleteError, setDeleteError] = useState('');
  const [isSaving, setIsSaving] = useState(false); const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (auth.ready && !auth.session) void navigate({ to: '/login', replace: true });
  }, [auth.ready, auth.session, navigate]);
  const students = (data?.students ?? []).map(student => addedIds.includes(student.id) ? { ...student, source: 'local' as const } : student);
  const view = search.view === 'list' ? 'list' : 'grid'; const source = search.source === 'local' ? 'local' : 'all'; const sort = search.sort === 'za' ? 'za' : 'az'; const q = (search.q ?? '').slice(0,200);
  const visible = filterStudents(students, q, source, sort);
  const sectionTitles: Record<DashboardSection, string> = {
    students: 'Students',
    timetable: 'Timetable',
    notes: 'Saved notes',
    attendance: 'Attendance tracker',
  };
  function update(fields: { q?: string; view?: string; source?: string; sort?: string }) { void navigate({ to: '.', search: prev => ({ ...prev, ...fields }), replace: true, resetScroll: false }); }
  function openAddForm() {
    setEditing(null); setName(''); setEmail(''); setDepartment(''); setYear('1');
    setErrors({}); setFormError(''); setAddOpen(true);
  }
  function openEditForm(student: Student) {
    setEditing(student); setName(student.name); setEmail(student.email); setDepartment(student.department); setYear(String(student.year));
    setErrors({}); setFormError(''); setAddOpen(true);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = (editing ? updateStudentSchema : newStudentSchema).safeParse({ name, email, department, year });
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      setErrors({
        ...(fields.name?.[0] ? { name: fields.name[0] } : {}),
        ...(fields.email?.[0] ? { email: fields.email[0] } : {}),
        ...(fields.department?.[0] ? { department: fields.department[0] } : {}),
        ...(fields.year?.[0] ? { year: fields.year[0] } : {}),
      });
      return;
    }

    setErrors({});
    setFormError('');
    setIsSaving(true);
    try {
      const saved = editing
        ? await updateStudent(editing.id, result.data)
        : await createStudent(result.data);
      const student = editing ? { ...saved, source: editing.source } : saved;
      queryClient.setQueryData(studentsQuery.queryKey, current => current
        ? { ...current, error: null, students: editing
          ? current.students.map(existing => existing.id === student.id ? student : existing)
          : [...current.students, student] }
        : current);
      if (!editing) setAddedIds(prev => [...prev, student.id]);
      setAddOpen(false);
      setName(''); setEmail(''); setDepartment(''); setYear('1');
      update({ q: '', source: 'all' });
      setNotice(editing ? `${student.name} was updated.` : `${student.name} was added to your students.`);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'We couldn’t save this student. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }
  async function confirmDelete() {
    if (!deleting || isDeleting) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      await deleteStudent(deleting.id);
      queryClient.setQueryData(studentsQuery.queryKey, current => current
        ? { ...current, error: null, students: current.students.filter(student => student.id !== deleting.id) }
        : current);
      setAddedIds(prev => prev.filter(id => id !== deleting.id));
      setNotice(`${deleting.name} was deleted.`);
      setDeleting(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'We couldn’t delete this student. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  }
  if (!auth.ready || !auth.session || isPending || !data) {
    return <div className="loading-screen"><GraduationCap size={36}/><p>Loading...</p></div>;
  }
  const isAdmin = auth.session.user.role === 'admin';
  return <div className="app-shell" id="top"><AppNavbar active="dashboard" count={students.length} onHelp={() => setHelpOpen(true)}/><div className="main-shell">
    <header className="topbar"><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><strong>{sectionTitles[section]}</strong></div><div className="topbar-right"><span className="live-label"><span/>Student workspace</span><span className="topbar-divider"/><span className="top-avatar">SH</span></div></header>
    <main className="main-content">
      <div className="page-heading"><div><div className="eyebrow">YOUR COMMUNITY, CONNECTED</div><h1>{sectionTitles[section]}<span className="heading-dot">.</span></h1><p>A little organization. A lot of potential.</p></div>{isAdmin && section === 'students' && <button className="primary-button" onClick={openAddForm} data-testid="add-student-ready"><Plus size={18}/>Add student</button>}</div>
      <section className="welcome-banner" aria-label="Welcome"><div className="welcome-copy"><span className="welcome-label"><span/>A PLACE FOR EVERY STUDENT</span><h2>Great things start<br/>with great people.</h2><p>Keep your student community close.<br/>Find, connect, and help them thrive — all in one place.</p></div><div className="banner-art" aria-hidden="true"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><span className="art-spark spark-one">✧</span><span className="art-spark spark-two">✧</span><div className="art-card art-card-back"><div className="art-person"><Users size={27}/></div><span/><span/></div><div className="art-card art-card-front"><span className="art-cap"><GraduationCap size={57} strokeWidth={1.4}/></span><div className="art-card-line"/><div className="art-card-line short"/><span className="art-check"><Check size={17}/></span></div><div className="art-caption"><span/>Growing, together.</div></div></section>
      <section className="stats-grid" aria-label="Student statistics">
        <div className="stat-card"><span className="stat-icon mint"><Users size={21}/></span><div><span>Total students</span><strong>{students.length}<small>In your community</small></strong></div></div>
        <div className="stat-card"><span className="stat-icon lavender"><Globe size={21}/></span><div><span>API students</span><strong>{students.filter(s=>s.source==='api').length}<small>From your student API</small></strong></div><span className="stat-tag">Connected</span></div>
        <div className="stat-card"><span className="stat-icon peach"><UserPlus size={21}/></span><div><span>Added this session</span><strong>{students.filter(s=>s.source==='local').length}<small>New faces, new potential</small></strong></div></div>
      </section>
      <nav className="dashboard-tabs" aria-label="Dashboard sections">
        <button type="button" aria-current={section === 'students' ? 'page' : undefined} className={section === 'students' ? 'selected' : ''} onClick={() => setSection('students')}><Users size={16}/>Students directory</button>
        <button type="button" aria-current={section === 'timetable' ? 'page' : undefined} className={section === 'timetable' ? 'selected' : ''} onClick={() => setSection('timetable')}><CalendarDays size={16}/>Timetable</button>
        <button type="button" aria-current={section === 'notes' ? 'page' : undefined} className={section === 'notes' ? 'selected' : ''} onClick={() => setSection('notes')}><StickyNote size={16}/>Saved notes</button>
        <button type="button" aria-current={section === 'attendance' ? 'page' : undefined} className={section === 'attendance' ? 'selected' : ''} onClick={() => setSection('attendance')}><ClipboardCheck size={16}/>Attendance</button>
      </nav>
      {section === 'students' ? <section className="directory" id="directory"><div className="directory-heading"><div><h2>Student directory <span>{students.length}</span></h2><p>All your students. One thoughtfully organized space.</p></div><span className="directory-note"><span/>Your community at a glance</span></div>
        <div className="directory-tabs"><button className={source==='all'?'selected':''} onClick={()=>update({source:'all'})}>All students <span>{students.length}</span></button><button className={source==='local'?'selected':''} onClick={()=>update({source:'local'})}>Added this session <span>{students.filter(s=>s.source==='local').length}</span></button></div>
        <div className="toolbar"><div className="search-field"><Search size={18}/><input aria-label="Search students" placeholder="Search by name, email, or department..." value={q} maxLength={200} onChange={e=>update({q:e.target.value})}/>{q && <button aria-label="Clear search" onClick={()=>update({q:''})}><X size={15}/></button>}<span className="search-hint">Search</span></div><div className="toolbar-right"><div className="sort-control"><ArrowDownAZ size={17}/><Select value={sort} onValueChange={v=>update({sort:v})}><SelectTrigger aria-label="Sort students"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="az">Name: A–Z</SelectItem><SelectItem value="za">Name: Z–A</SelectItem></SelectContent></Select></div><div className="view-toggle" aria-label="Directory layout"><button aria-label="Grid view" aria-pressed={view==='grid'} className={view==='grid'?'selected':''} onClick={()=>update({view:'grid'})}><Grid2X2 size={17}/></button><button aria-label="List view" aria-pressed={view==='list'} className={view==='list'?'selected':''} onClick={()=>update({view:'list'})}><List size={19}/></button></div></div></div>
        {notice && <div role="status" className="notice"><Check size={16}/>{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice('')}><X size={15}/></button></div>}
        {data.error && <div role="alert" className="api-error"><p>{data.error}</p><button className="secondary-button" disabled={isFetching} onClick={()=>void refetch()}><RefreshCw size={15}/>{isFetching?'Loading...':'Try again'}</button></div>}
        <div className="results-summary"><span>Showing <strong>{visible.length}</strong> of <strong>{students.length}</strong> students</span><span><span className="tiny-dot"/>A community full of potential</span></div>
        {visible.length ? <div className={`student-grid ${view==='list'?'student-list':''}`} data-testid="student-directory">{visible.map(student=><StudentCard key={student.id} student={student} list={view==='list'} {...(isAdmin ? { onDelete: (target: Student) => {setDeleteError('');setDeleting(target);}, onEdit: openEditForm } : {})} onDetails={setDetail}/>)}</div> : !data.error && <div className="empty-state"><Search size={32}/><h3>{q ? 'No students found' : 'Your next great connection starts here'}</h3><p>{q ? 'Try a different name, email, or department.' : 'There are no students to display yet.'}</p>{q ? <button className="secondary-button" onClick={()=>update({q:''})}>Clear search</button> : isAdmin && <button className="secondary-button" onClick={openAddForm}>Add your first student</button>}</div>}
        <div className="directory-bottom"><span>People, not just profiles.</span><span><BookOpen size={14}/>Every student has a story.</span></div>
      </section> : <DashboardModules section={section} isAdmin={isAdmin}/>}<Footer/>
    </main>
    {isAdmin && <Dialog open={addOpen} onOpenChange={open=>{if(!isSaving){setAddOpen(open);if(open)setFormError('');}}}>
      <DialogContent className="hub-dialog">
        <DialogHeader>
          <span className="dialog-icon"><UserPlus size={24}/></span>
          <DialogTitle>{editing ? 'Edit student' : 'Add a student'}</DialogTitle>
          <DialogDescription>{editing ? 'Update this student’s details.' : 'A new face. A world of possibilities. Add them to your community.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate>
          <label htmlFor="student-name">Full name <span>*</span></label>
          <input id="student-name" autoComplete="name" placeholder="e.g. Alex Morgan" value={name} maxLength={100} onChange={e=>setName(e.target.value)} aria-invalid={!!errors.name} aria-describedby={errors.name?'name-error':undefined}/>
          {errors.name && <p className="field-error" id="name-error">{errors.name}</p>}
          <label htmlFor="student-email">Email address <span>*</span></label>
          <input id="student-email" type="email" autoComplete="email" placeholder="alex@example.com" value={email} maxLength={255} onChange={e=>setEmail(e.target.value)} aria-invalid={!!errors.email} aria-describedby={errors.email?'email-error':undefined}/>
          {errors.email && <p className="field-error" id="email-error">{errors.email}</p>}
          <label htmlFor="student-department">Department <span>*</span></label>
          <input id="student-department" autoComplete="organization-title" placeholder="e.g. Computer Science" value={department} maxLength={100} onChange={e=>setDepartment(e.target.value)} aria-invalid={!!errors.department} aria-describedby={errors.department?'department-error':undefined}/>
          {errors.department && <p className="field-error" id="department-error">{errors.department}</p>}
          <label htmlFor="student-year">Year <span>*</span></label>
          <input id="student-year" type="number" min={1} max={editing ? undefined : 4} step={1} value={year} onChange={e=>setYear(e.target.value)} aria-invalid={!!errors.year} aria-describedby={errors.year?'year-error':undefined}/>
          {errors.year && <p className="field-error" id="year-error">{errors.year}</p>}
          {formError && <p className="field-error" role="alert">{formError}</p>}
          <p className="form-note">{editing ? 'Enter a positive whole-number year.' : 'Enter a year from 1 to 4.'} Student records are saved by your local API.</p>
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={()=>setAddOpen(false)} disabled={isSaving}>Cancel</button>
            <button className="primary-button" type="submit" disabled={isSaving}>{isSaving?<RefreshCw size={16} className="animate-spin"/>:editing?<Pencil size={16}/>:<Plus size={16}/>} {isSaving?'Saving...':editing?'Save changes':'Add student'}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>}
    {isAdmin && <Dialog open={!!deleting} onOpenChange={open=>{if(!open&&!isDeleting){setDeleting(null);setDeleteError('');}}}>
      <DialogContent className="hub-dialog">
        <DialogHeader><DialogTitle>Delete this student?</DialogTitle><DialogDescription>{deleting?.name} will be permanently removed from the student database.</DialogDescription></DialogHeader>
        {deleteError && <p className="field-error" role="alert">{deleteError}</p>}
        <div className="dialog-actions">
          <button className="secondary-button" onClick={()=>{setDeleting(null);setDeleteError('');}} disabled={isDeleting}>Cancel</button>
          <button className="danger-button" onClick={()=>void confirmDelete()} disabled={isDeleting}>{isDeleting?'Deleting...':'Delete student'}</button>
        </div>
      </DialogContent>
    </Dialog>}
    <Dialog open={!!detail} onOpenChange={open=>!open&&setDetail(null)}><DialogContent className="hub-dialog"><DialogHeader><span className="student-avatar avatar-mint">{initials(detail?.name ?? '')}</span><DialogTitle>{detail?.name}</DialogTitle><DialogDescription>{detail?.source==='api'?'Student information from your local student API.':'Added to your community this session.'}</DialogDescription></DialogHeader><div className="profile-details"><p><Users size={18}/><span><small>Student ID</small>{detail?.id}</span></p><p><Mail size={18}/><span><small>Email address</small>{detail?.email}</span></p><p><Building2 size={18}/><span><small>Department</small>{detail?.department}</span></p><p><GraduationCap size={18}/><span><small>Year</small>{detail?.year}</span></p></div></DialogContent></Dialog>
    <Dialog open={helpOpen} onOpenChange={setHelpOpen}><DialogContent className="hub-dialog"><DialogHeader><DialogTitle>A little help from Student Hub</DialogTitle><DialogDescription>Your directory, made simple.</DialogDescription></DialogHeader><div className="help-content"><p><strong>Find your people.</strong> Search by name, email, or department. Switch between grid and list views, or sort by name.</p><p><strong>Grow your community.</strong> Add a student with their name, email, and department. Open any profile to see more details.</p><p><strong>Your student API.</strong> Student records are loaded from and added to your local Express backend.</p></div></DialogContent></Dialog>
  </div></div>;
}
