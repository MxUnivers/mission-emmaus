import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
export default function SetupAdmin(){
 const {isAdmin}=useAuth();
 return <section className="p-8 space-y-4"><h1 className="text-2xl font-bold">Administration</h1>
 <p>Le premier compte administrateur est créé par le seed de l’API. Les comptes suivants sont gérés depuis l’administration.</p>
 <Link className="underline" to={isAdmin?'/admin/users':'/login'}>{isAdmin?'Gérer les comptes':'Se connecter'}</Link></section>;
}
