const HINT = 5;

// Hang Quỷ Đói: diệt sạch thì hang im tới vòng sau, điểm kỹ năng chỉ thưởng một lần mỗi phiên.
export class Den {
  constructor(game) {
    this.game = game;
    this.rewarded = false;
  }

  kill(dead) {
    const g = this.game, { map } = g.zones.current;
    if (g.zones.id !== 'den' || map.cleared || !dead.room) return;
    const left = g.monsters.active.filter((m) => m.alive && m.room).length;
    if (left) {
      if (left <= HINT) g.ui.toast(`Trong hang còn ${left} con`, '#ffd98a');
      return;
    }
    if (!g.scenes?.on('gate')) this.close(map); // đang có cảnh thì cảnh tự chốt
  }

  close(map = this.game.zones.current.map) {
    const g = this.game;
    if (map.cleared) return;
    map.cleared = true;
    const first = !this.rewarded;
    this.rewarded = true;
    if (first) g.player.tree.points++;
    g.audio.play('legendary', g.player);
    g.ui.banner('HANG ĐÃ SẠCH', first ? 'Nhận 1 điểm kỹ năng (K)' : 'Lũ quỷ sẽ trở lại ở vòng sau.');
  }
}
