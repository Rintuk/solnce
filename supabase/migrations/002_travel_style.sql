-- Где человек любит отдыхать (гость) или где его жильё (хозяин).
-- Выбирается на шаге знакомства с Капи; от этого зависит образ Капи и подборки на главной.
alter table public.profiles
  add column if not exists travel_style text check (travel_style in ('beach', 'mountains', 'city'));

-- Пользователь может менять это поле в своём профиле
grant update (travel_style) on public.profiles to authenticated;
