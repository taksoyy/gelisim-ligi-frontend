import React, { useState, useEffect } from 'react';
import { Trophy, Star, Plus, CheckCircle, Target, Zap, ShieldAlert, History, TrendingUp, Users, Rocket, Trash2, Eraser, RotateCcw, Camera } from 'lucide-react';

// Başlangıçta hafızada veri var mı diye kontrol eden yardımcı fonksiyon
const getInitialData = () => {
  const lastUser = localStorage.getItem('oyun_last_logged_in');
  if (lastUser) {
    const savedData = localStorage.getItem(`oyun_data_${lastUser.toLowerCase()}`);
    if (savedData) return JSON.parse(savedData);
  }
  return null;
};

export default function App() {
  const initialData = getInitialData();

  // --- DURUMLAR (STATES) ---
  const [currentUser, setCurrentUser] = useState(initialData?.user || null);
  const [goals, setGoals] = useState(initialData?.goals || []);
  const [completedGoals, setCompletedGoals] = useState(initialData?.completedGoals || []);
  const [timeLeft, setTimeLeft] = useState(''); // Geri Sayım Sayacı
  const [xpBackup, setXpBackup] = useState(null); // Puan geri alma sistemi için yedek

  // Form durumları
  const [registerForm, setRegisterForm] = useState({ username: '', password: '' });
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const fixedXp = 50;

  const [message, setMessage] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const API_BASE_URL = 'http://localhost:8080/api';

  // --- ZAMANLAYICI (GERİ SAYIM) ---
  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date();
      const nextSunday = new Date();
      const daysUntilSunday = 7 - now.getDay();

      if (now.getDay() === 0) {
        nextSunday.setDate(now.getDate() + 7);
      } else {
        nextSunday.setDate(now.getDate() + daysUntilSunday);
      }
      nextSunday.setHours(0, 0, 0, 0);

      const difference = nextSunday.getTime() - now.getTime();
      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);

      return `${days}g ${hours}sa ${minutes}dk`;
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 60000);
    return () => clearInterval(timer);
  }, []);

  // --- YENİ BARAJLARA GÖRE KESİN LİG SINIRLARI ---
  const getLeagueThresholds = (leagueName) => {
    if (!leagueName) return { min: 0, max: 1000 };
    if (leagueName.includes('Bronz')) return { min: 0, max: 1000 };
    if (leagueName.includes('Gümüş')) return { min: 1000, max: 2000 };
    if (leagueName.includes('Altın')) return { min: 2000, max: 4000 };
    if (leagueName.includes('Platinium')) return { min: 4000, max: 8000 };
    return { min: 8000, max: 8000 }; // Elmas
  };

  const thresholds = getLeagueThresholds(currentUser?.currentLeague?.name);
  const currentXp = currentUser?.weeklyXp || 0;
  const progressPercent = Math.min(100, (currentXp / thresholds.max) * 100);

  // --- MÜKEMMEL KAYIT SİSTEMİ (OTOMATİK SENKRONİZASYON) ---
  useEffect(() => {
    if (currentUser) {
      const usernameKey = currentUser.username.toLowerCase();
      const dataPackage = {
        user: currentUser,
        goals: goals,
        completedGoals: completedGoals,
        friends: []
      };
      localStorage.setItem(`oyun_data_${usernameKey}`, JSON.stringify(dataPackage));
      localStorage.setItem('oyun_last_logged_in', usernameKey);
    }
  }, [currentUser, goals, completedGoals]);

  // Geçici Mesaj Gösterici
  const showMessage = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3000);
  };

  // 1. Kayıt Ol / Giriş Yap
  const handleRegister = async (e) => {
    e.preventDefault();
    const inputUsername = registerForm.username.trim().toLowerCase();
    setIsLoading(true);

    const savedDataStr = localStorage.getItem(`oyun_data_${inputUsername}`);
    if (savedDataStr) {
      const parsed = JSON.parse(savedDataStr);
      setCurrentUser(parsed.user);
      setGoals(parsed.goals || []);
      setCompletedGoals(parsed.completedGoals || []);
      showMessage('Tekrar hoş geldin, ' + parsed.user.username + '!');
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/users/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registerForm)
      });

      if (response.ok) {
        const userData = await response.json();
        setCurrentUser(userData);
        setGoals([]);
        setCompletedGoals([]);
        showMessage('Başarıyla giriş yapıldı! Hoş geldin ' + userData.username);
      } else {
        throw new Error("Kullanıcı adı alınmış veya sunucu hatası.");
      }
    } catch (error) {
      console.error("Kayıt hatası:", error);
      const demoUser = {
        id: Date.now(),
        username: registerForm.username,
        totalXp: 0,
        weeklyXp: 0,
        streakCount: 1,
        currentLeague: { name: 'Bronz Lig', level: 1 }
      };

      setCurrentUser(demoUser);
      setGoals([]);
      setCompletedGoals([]);
      showMessage('Demo modunda giriş yapıldı (Sunucuya bağlanılamadı).', 'warning');
    }
    setIsLoading(false);
  };

  // Çıkış Yap
  const handleLogout = () => {
    setCurrentUser(null);
    setGoals([]);
    setCompletedGoals([]);
    setXpBackup(null);
    localStorage.removeItem('oyun_last_logged_in');
  };

  // 2. Yeni Görev Ekleme
  const handleAddGoal = (e) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;

    const newGoal = { id: Date.now(), title: newGoalTitle, xpReward: fixedXp };
    setGoals(prev => [...prev, newGoal]);
    setNewGoalTitle('');
    showMessage('Yeni görev eklendi!');
  };

  // 3. Görevi Tamamlama (ANINDA TERFİ SİSTEMİ)
  const handleCompleteGoal = (goalId, title) => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
    const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const completedRecord = { id: goalId, title: title, date: dateStr, time: timeStr, xp: fixedXp };

    setGoals(prev => prev.filter(g => g.id !== goalId));
    setCompletedGoals(prev => [completedRecord, ...prev]);

    setCurrentUser(prev => {
      const newWeeklyXp = prev.weeklyXp + fixedXp;
      const newTotalXp = prev.totalXp + fixedXp;
      let newLevel = prev.currentLeague?.level || 1;
      let newLeagueName = prev.currentLeague?.name || 'Bronz Lig';

      // Anında Terfi Kontrolü (Zincirleme)
      let promoted = false;
      while(true) {
        if (newLevel === 1 && newWeeklyXp >= 1000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; promoted = true; }
        else if (newLevel === 2 && newWeeklyXp >= 2000) { newLevel = 3; newLeagueName = 'Altın Lig'; promoted = true; }
        else if (newLevel === 3 && newWeeklyXp >= 4000) { newLevel = 4; newLeagueName = 'Platinium Lig'; promoted = true; }
        else if (newLevel === 4 && newWeeklyXp >= 8000) { newLevel = 5; newLeagueName = 'Elmas Lig'; promoted = true; }
        else break;
      }

      if (promoted) {
         showMessage(`🎉 İnanılmaz! ${newLeagueName}'e Yükseldin! 🏆`, 'success');
      } else {
         showMessage(`Harika! ${fixedXp} XP kazandın! 🚀`, 'success');
      }

      return {
        ...prev,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };
    });
  };

  // 3.5 TÜM GÖREVLERİ AYNI ANDA TAMAMLAMA
  const handleCompleteAllGoals = () => {
    if (goals.length === 0) return;

    const now = new Date();
    const dateStr = now.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
    const timeStr = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

    // Tüm görevleri tamamlandı formatına çevir
    const newCompletedRecords = goals.map(g => ({
      id: g.id,
      title: g.title,
      date: dateStr,
      time: timeStr,
      xp: g.xpReward || fixedXp
    }));

    const totalXpGained = newCompletedRecords.reduce((sum, record) => sum + record.xp, 0);

    setCompletedGoals(prev => [...newCompletedRecords, ...prev]);
    setGoals([]); // Yapılacakları boşalt

    setCurrentUser(prev => {
      const newWeeklyXp = prev.weeklyXp + totalXpGained;
      const newTotalXp = prev.totalXp + totalXpGained;
      let newLevel = prev.currentLeague?.level || 1;
      let newLeagueName = prev.currentLeague?.name || 'Bronz Lig';

      // Toplu XP ile Anında Terfi Kontrolü
      let promoted = false;
      while(true) {
        if (newLevel === 1 && newWeeklyXp >= 1000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; promoted = true; }
        else if (newLevel === 2 && newWeeklyXp >= 2000) { newLevel = 3; newLeagueName = 'Altın Lig'; promoted = true; }
        else if (newLevel === 3 && newWeeklyXp >= 4000) { newLevel = 4; newLeagueName = 'Platinium Lig'; promoted = true; }
        else if (newLevel === 4 && newWeeklyXp >= 8000) { newLevel = 5; newLeagueName = 'Elmas Lig'; promoted = true; }
        else break;
      }

      if (promoted) {
         showMessage(`🎉 Efsanevi başarı! ${newLeagueName}'e Yükseldin! 🏆`, 'success');
      } else {
         showMessage(`Harika! ${goals.length} görev tamamlandı, ${totalXpGained} XP kazandın! 🚀`, 'success');
      }

      return {
        ...prev,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };
    });
  };

  // --- DÜZELTİLDİ: XP SİLME VE KESİN ANINDA KÜME DÜŞME MANTIĞI ---
  const deductXpAndCheckDemotion = (xpToDeduct) => {
    setCurrentUser(prev => {
      const newWeeklyXp = Math.max(0, prev.weeklyXp - xpToDeduct);
      const newTotalXp = Math.max(0, prev.totalXp - xpToDeduct);
      let newLevel = prev.currentLeague?.level || 1;
      let newLeagueName = prev.currentLeague?.name || 'Bronz Lig';

      let demoted = false;
      // XP azaldığında puan aralığına göre kesin anında küme düşme
      while(true) {
          if (newLevel === 5 && newWeeklyXp < 8000) { newLevel = 4; newLeagueName = 'Platinium Lig'; demoted = true; }
          else if (newLevel === 4 && newWeeklyXp < 4000) { newLevel = 3; newLeagueName = 'Altın Lig'; demoted = true; }
          else if (newLevel === 3 && newWeeklyXp < 2000) { newLevel = 2; newLeagueName = 'Gümüş Lig'; demoted = true; }
          else if (newLevel === 2 && newWeeklyXp < 1000) { newLevel = 1; newLeagueName = 'Bronz Lig'; demoted = true; }
          else break;
      }

      if (demoted) {
         showMessage(`XP azaldığı için ${newLeagueName}'e düştün! 🔻`, 'error');
      } else {
         showMessage(`İşlem geri alındı. -${xpToDeduct} XP kaybedildi.`, 'warning');
      }

      return {
        ...prev,
        totalXp: newTotalXp,
        weeklyXp: newWeeklyXp,
        currentLeague: { name: newLeagueName, level: newLevel }
      };
    });
  };

  // 4. Tamamlanan Görevi Geri Alma (YENİ MANTIK: Yapılacaklara Döndür)
  const handleDeleteCompletedGoal = (recordId, xpReward) => {
    // 1. Geri alınacak görevi bul
    const goalToRestore = completedGoals.find(r => r.id === recordId);

    // 2. Eğer görev varsa, Yapılacaklar (Goals) listesine geri ekle
    if (goalToRestore) {
      setGoals(prev => [...prev, { id: goalToRestore.id, title: goalToRestore.title, xpReward: goalToRestore.xp }]);
    }

    // 3. Geçmiş (CompletedGoals) listesinden çıkar
    setCompletedGoals(prev => prev.filter(r => r.id !== recordId));

    // 4. XP'yi geri al (ve gerekiyorsa lig düşür)
    deductXpAndCheckDemotion(xpReward);
  };

  // 5. TÜM Tamamlanan Görevleri Temizleme
  const handleDeleteAllCompletedGoals = () => {
    if (completedGoals.length === 0) return;
    const totalXpToDeduct = completedGoals.reduce((sum, goal) => sum + (goal.xp || fixedXp), 0);
    setCompletedGoals([]);
    deductXpAndCheckDemotion(totalXpToDeduct);
  };

  // --- YENİ: PUANLARI KOMPLE SIFIRLAMA VE GERİ ALMA ---
  const handleWipePoints = () => {
    if (!currentUser) return;

    // Anlık durumu yedeğe al
    setXpBackup({
      totalXp: currentUser.totalXp,
      weeklyXp: currentUser.weeklyXp,
      currentLeague: currentUser.currentLeague
    });

    // Puanları sıfırla
    setCurrentUser(prev => ({
      ...prev,
      totalXp: 0,
      weeklyXp: 0,
      currentLeague: { name: 'Bronz Lig', level: 1 }
    }));
    showMessage('Tüm puanlar sıfırlandı ve Bronz Lige dönüldü!', 'warning');
  };

  const handleRestorePoints = () => {
    if (!currentUser || !xpBackup) return;

    // Yedekten geri yükle
    setCurrentUser(prev => ({
      ...prev,
      totalXp: xpBackup.totalXp,
      weeklyXp: xpBackup.weeklyXp,
      currentLeague: xpBackup.currentLeague
    }));

    setXpBackup(null); // Yedeği boşalt
    showMessage('Puanlar ve lig başarıyla geri yüklendi!', 'success');
  };

  // --- YENİ: PROFİL RESMİ YÜKLEME ---
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        // Resmi base64 formatına çevirip kullanıcı durumuna kaydediyoruz
        setCurrentUser(prev => ({ ...prev, profilePicture: reader.result }));
        showMessage('Profil resmi güncellendi!', 'success');
      };
      reader.readAsDataURL(file);
    }
  };

  // --- EKRAN ÇİZİMLERİ (RENDER) ---

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 p-8 rounded-2xl shadow-2xl max-w-md w-full border border-slate-700">
          <div className="text-center mb-8">
            <div className="bg-indigo-500 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-500/30">
              <Trophy size={32} className="text-white" />
            </div>
            <h1 className="text-3xl font-extrabold text-white mb-2">Gelişim Ligi</h1>
            <p className="text-slate-400">Görevleri tamamla, seviye atla, ligin şampiyonu ol!</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Kullanıcı Adı</label>
              <input
                type="text"
                required
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={registerForm.username}
                onChange={e => setRegisterForm({...registerForm, username: e.target.value})}
                placeholder="Kahraman ismini gir"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Şifre</label>
              <input
                type="password"
                required
                className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                value={registerForm.password}
                onChange={e => setRegisterForm({...registerForm, password: e.target.value})}
                placeholder="••••••••"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 px-4 rounded-lg transition-colors flex justify-center items-center gap-2 mt-6 disabled:opacity-50 text-lg shadow-lg shadow-indigo-600/30"
            >
              {isLoading ? 'Bağlanıyor...' : 'Giriş Yap / Kayıt Ol'} <Zap size={20} />
            </button>
          </form>

          {message && (
             <div className={`mt-4 p-3 rounded-lg text-sm flex items-center gap-2 ${
               message.type === 'error' ? 'bg-red-500/20 text-red-300' :
               message.type === 'warning' ? 'bg-amber-500/20 text-amber-300' :
               'bg-emerald-500/20 text-emerald-300'
             }`}>
               <ShieldAlert size={16} />
               {message.text}
             </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-12">
      <header className="bg-white shadow-sm border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="text-indigo-600" size={24} />
            <h1 className="font-extrabold text-xl tracking-tight text-slate-900">GelişimLigi</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5 bg-amber-100 text-amber-700 px-3 py-1.5 rounded-full font-bold text-sm shadow-sm">
              <Star size={16} className="fill-amber-500 text-amber-500" />
              {currentUser.totalXp} XP
            </div>
            <button
              onClick={handleLogout}
              className="text-sm font-semibold text-slate-500 hover:text-red-500 transition-colors"
            >
              Çıkış
            </button>
          </div>
        </div>
      </header>

      {message && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 animate-bounce">
          <div className={`px-6 py-3 rounded-full shadow-lg font-semibold flex items-center gap-2 ${
            message.type === 'error' ? 'bg-red-500 text-white' :
            message.type === 'warning' ? 'bg-amber-500 text-white' :
            'bg-emerald-500 text-white'
          }`}>
             <CheckCircle size={20} />
             {message.text}
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 mt-8 grid grid-cols-1 xl:grid-cols-4 gap-8">

        {/* SOL KOLON (Profil, Lig, Geçmiş) */}
        <div className="xl:col-span-1 space-y-6">

          {/* 1. Profil Kartı */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center relative overflow-hidden">

             {/* Tıklanabilir Profil Resmi Alanı */}
             <div className="relative w-24 h-24 mx-auto mb-3 group">
               {currentUser.profilePicture ? (
                 <img
                   src={currentUser.profilePicture}
                   alt="Profil"
                   className="w-24 h-24 rounded-full object-cover border-4 border-indigo-100 shadow-inner"
                 />
               ) : (
                 <div className="w-24 h-24 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full flex items-center justify-center shadow-inner border-4 border-indigo-100">
                   <span className="text-4xl text-white font-black">{currentUser.username.charAt(0).toUpperCase()}</span>
                 </div>
               )}

               <label className="absolute inset-0 flex items-center justify-center bg-black/40 text-white rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity" title="Profil Resmini Değiştir">
                 <Camera size={24} />
                 <input
                   type="file"
                   accept="image/*"
                   className="hidden"
                   onChange={handleImageUpload}
                 />
               </label>
             </div>

             <h2 className="text-xl font-bold text-slate-800">@{currentUser.username}</h2>

             <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 mt-4">
               <div>
                 <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Haftalık XP</p>
                 <p className="text-2xl font-black text-indigo-600">{currentUser.weeklyXp}</p>
               </div>
               <div>
                 <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-1">Seri (Gün)</p>
                 <p className="text-2xl font-black text-orange-500">{currentUser.streakCount} 🔥</p>
               </div>
             </div>

             {/* PUAN SIFIRLAMA VE GERİ ALMA BUTONLARI */}
             <div className="mt-5 flex gap-2 justify-center border-t border-slate-100 pt-4">
               <button
                 onClick={handleWipePoints}
                 className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1"
                 title="Tüm kazanılan puanları sıfırlar"
               >
                 <Eraser size={14} /> Puanları Sil
               </button>
               {xpBackup && (
                 <button
                   onClick={handleRestorePoints}
                   className="flex-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold py-2 px-3 rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm"
                   title="Silinen puanları geri yükler"
                 >
                   <RotateCcw size={14} /> Geri Al
                 </button>
               )}
             </div>
          </div>

          {/* 2. GELİŞMİŞ LİG TAKİP BÖLÜMÜ */}
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-md p-6 text-white relative">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="text-amber-400" size={24} />
              <h3 className="font-bold text-lg">Lig Durumu</h3>
            </div>

            <div className="bg-slate-700/50 rounded-xl p-4 mb-4 border border-slate-600">
              <p className="text-xs text-slate-400 font-semibold uppercase tracking-widest mb-1">Mevcut Ligin</p>
              <p className="text-xl font-black text-amber-400 flex items-center gap-2">
                <Trophy size={20} className="text-amber-400" />
                {currentUser.currentLeague ? currentUser.currentLeague.name : 'Bronz Lig'}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between text-xs font-semibold text-slate-400">
                <span>{currentXp} / {thresholds.max} XP (Terfi)</span>
                <span className="text-indigo-300 font-bold bg-indigo-900/50 px-2 py-1 rounded-md flex items-center gap-1">
                  ⏳ {timeLeft}
                </span>
              </div>

              <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden border border-slate-600 relative">
                <div
                  className="h-3 rounded-full transition-all duration-1000 bg-indigo-500"
                  style={{ width: `${progressPercent}%` }}
                ></div>
              </div>

              <p className="text-xs text-slate-400 text-center mt-2 font-bold">
                Terfi etmek için puan toplamaya devam et!
              </p>
            </div>
          </div>

          {/* 3. Tamamlanan Görevler (Geçmiş) */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">

            <div className="flex items-center justify-between mb-4">
              <h3 className="text-md font-bold text-slate-800 flex items-center gap-2">
                <History className="text-slate-500" size={20} />
                Görev Geçmişi
              </h3>
              {completedGoals.length > 0 && (
                <button
                  onClick={handleDeleteAllCompletedGoals}
                  className="text-xs font-bold text-red-500 hover:text-red-600 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                  title="Tüm geçmişi ve kazanılan XP'leri siler"
                >
                  <Trash2 size={14} /> Tümü
                </button>
              )}
            </div>

            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
              {completedGoals.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Henüz tamamlanmış bir görevin yok.</p>
              ) : (
                completedGoals.map((record, index) => (
                  <div key={index} className="flex gap-3 items-start relative pb-4 border-b border-slate-50 last:border-0 last:pb-0 group">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-1">
                      <CheckCircle size={16} className="text-emerald-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-700">{record.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-bold text-amber-600">+{record.xp} XP</span>
                        <span className="text-xs text-slate-400">• {record.date} {record.time}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteCompletedGoal(record.id, record.xp)}
                      className="text-slate-400 hover:text-amber-500 bg-white hover:bg-amber-50 rounded-lg transition-colors p-2 opacity-0 group-hover:opacity-100"
                      title="Geri Al (Yapılacaklara Döndür)"
                    >
                      <RotateCcw size={16} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* ORTA VE SAĞ KOLONLAR (Görevler ve Arkadaşlar) */}
        <div className="xl:col-span-3 space-y-6">

          {/* Yeni Görev Ekleme Formu */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Target className="text-indigo-500" />
              Yeni Görev Belirle
            </h2>
            <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Örn: 30 dk kitap oku, odayı topla..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
                value={newGoalTitle}
                onChange={e => setNewGoalTitle(e.target.value)}
              />

              <div className="bg-amber-50 border border-amber-200 text-amber-700 font-bold px-4 rounded-xl flex items-center justify-center gap-1 shadow-sm py-3.5 sm:py-0">
                 <Star size={18} className="fill-amber-500" />
                 <span>+{fixedXp} XP</span>
              </div>

              <button
                type="submit"
                disabled={isLoading || !newGoalTitle.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-xl font-bold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                Ekle <Plus size={20} />
              </button>
            </form>
          </div>

          {/* İç Izgara: Yapılacaklar vs Arkadaşlar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

            {/* Görev Listesi (Sol Taraf) */}
            <div>
              {/* YENİ: TÜMÜNÜ TAMAMLA BUTONU EKLENDİ */}
              <div className="flex items-center justify-between mb-4 px-1">
                <h2 className="text-lg font-bold text-slate-800">Yapılacaklar ({goals.length})</h2>
                {goals.length > 0 && (
                  <button
                    onClick={handleCompleteAllGoals}
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                    title="Listelenen tüm görevleri tamamla"
                  >
                    <CheckCircle size={14} /> Tümünü Tamamla
                  </button>
                )}
              </div>

              {goals.length === 0 ? (
                <div className="text-center py-16 bg-white border border-slate-200 border-dashed rounded-2xl text-slate-500">
                  <Target size={48} className="mx-auto mb-4 opacity-20 text-indigo-500" />
                  <p className="text-lg font-semibold text-slate-700 mb-1">Görev listen tertemiz!</p>
                  <p className="text-sm">Yukarıdan yeni bir görev ekleyerek gelişmeye devam et.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {goals.map((goal) => (
                    <div key={goal.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex items-center justify-between group hover:shadow-md hover:border-indigo-200 transition-all">
                      <div className="flex items-center gap-4">
                        <button
                          onClick={() => handleCompleteGoal(goal.id, goal.title)}
                          className="w-7 h-7 flex-shrink-0 rounded-full border-2 border-slate-300 group-hover:border-emerald-500 flex items-center justify-center text-transparent hover:bg-emerald-50 transition-colors"
                          title="Tamamla"
                        >
                           <CheckCircle size={20} className="group-hover:text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <div>
                          <h3 className="font-bold text-slate-800 leading-tight mb-1">{goal.title}</h3>
                          <p className="text-sm text-amber-600 font-bold flex items-center gap-1">
                            <Star size={14} className="fill-amber-500" /> +{fixedXp} XP
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sosyal Lig (Arkadaşlar) */}
            <div>
              <h2 className="text-lg font-bold text-slate-800 mb-4 px-1 flex items-center gap-2">
                <Users className="text-indigo-500" size={20} />
                Sosyal Lig (Arkadaşlar)
              </h2>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center flex flex-col items-center justify-center h-[300px]">
                <div className="bg-indigo-100 p-4 rounded-full mb-4 relative">
                  <Rocket size={48} className="text-indigo-600" />
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                  </span>
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">Çok Yakında!</h3>
                <p className="text-slate-500 max-w-xs mx-auto">
                  Arkadaşlarınla yarışabileceğin, liglerde yükselebileceğin sosyal mod hazırlanıyor. Takipte kal!
                </p>
              </div>
            </div>

          </div>
        </div>
      </main>
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
      `}} />
    </div>
  );
}