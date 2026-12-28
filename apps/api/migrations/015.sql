-- Deudas: a quién, en cuántas cuotas y qué cuota paga cada movimiento.
alter table accounts add party text check(length(party)<=160),
  add installments smallint check(installments between 1 and 600),
  add repeat text check(repeat in ('weekly','biweekly','semimonthly','monthly','quarterly','yearly'));
alter table accounts add constraint schedule check(
  (installments is null)=(repeat is null)
  and (installments is null or (kind in ('loan','receivable') and due is not null and opening>0)));
alter table movements add debt uuid, add installment smallint check(installment>0);
alter table movements add constraint installment_debt check(
  (debt is null)=(installment is null)
  and (debt is null or (kind='transfer' and (debt=account or debt=target)))),
  add foreign key(space,debt) references accounts(space,id),
  -- Two devices cannot pay the same installment twice.
  add unique(space,debt,installment);
