"""Observed end boards, priced at one copy each, independent of deck ranks."""
def consider(data,deck,player,units):
    if deck['strategy']!='leveling' or player['placement']!=1 or deck['conditions']:
        return
    base=set(deck['units'])-set(deck['summons'])
    roster=set(units)
    cost={c['name']:c['cost'] for c in data['catalogs']['champions'] if c['cost']>0}
    if (deck['mainCarry'] not in roster or len(player['units'])!=len(roster)
        or not len(base)<=len(roster)<=player['level']<=10
        or any(cost.get(n,0)<=0 for n in roster)):
        return
    added=roster-base
    if not any(cost[n]>=5 for n in added):
        return
    price=lambda group:sum(cost[n] for n in group)
    if price(roster)<=price(base):return
    items={i.get('ingameKey'):i['name'] for i in data['catalogs']['items']}
    emblems=[]
    for n,u in units.items():
        for key in u['items']:
            if 'emblem' in key.lower() or '상징' in items.get(key,''):
                if key not in items or '상징' not in items[key]:return
                emblems.append(n+' · '+items[key])
    ordered=lambda group:sorted(group,key=lambda n:(-cost[n],n))
    row=dict(level=player['level'],base=price(base),value=price(roster),units=ordered(roster),
             add=ordered(added),remove=ordered(base-roster),emblems=sorted(emblems))
    options=deck.setdefault('finalBoards',[])
    def priority(x):
        return (-x['value'],len(x['emblems']),x['level'],len(x['remove']),x['units'])
    rows=sorted(options+[row],key=priority)
    best=rows[0]
    plain=next((x for x in rows if not x['emblems']),None)
    deck['finalBoards']=[plain,best] if plain and best['emblems'] else [best]
