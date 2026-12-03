ALTER TABLE business_invitations
  ADD CONSTRAINT business_invitations_tenant_key UNIQUE (business_id, invitation_id);

ALTER TABLE staff_creation_events
  DROP CONSTRAINT staff_creation_events_invitation_id_fkey,
  ADD CONSTRAINT staff_creation_events_tenant_invitation_fkey
    FOREIGN KEY (business_id, invitation_id) REFERENCES business_invitations (business_id, invitation_id);

ALTER TABLE purchases ADD CONSTRAINT purchases_finite_amounts CHECK (
  total < 'Infinity'::numeric AND paid_amount < 'Infinity'::numeric AND balance < 'Infinity'::numeric
);

ALTER TABLE sales ADD CONSTRAINT sales_finite_amounts CHECK (
  total < 'Infinity'::numeric AND paid_amount < 'Infinity'::numeric AND balance < 'Infinity'::numeric
);

ALTER TABLE sale_repayments ADD CONSTRAINT sale_repayments_finite_amount CHECK (amount < 'Infinity'::numeric);
