% Test superposition and time invariance for a first-order model.
% ME 3017, Unit 1.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

% Try each model in turn.
f = @(t, x, u) -x + u;                          % linear, time-invariant
% f = @(t, x, u) -x + u + 0.5;                  % constant term
% f = @(t, x, u) -(1 + 0.8*cos(t))*x + u;       % linear, time-varying
% f = @(t, x, u) -x - 2*x^3 + u;                % nonlinear

A1 = 1;  A2 = 1;  tau = 2;                      % step size, sine size, delay (s)
u1 = @(t) A1*(t >= 1);
u2 = @(t) A2*sin(2*(t - 3)).*(t >= 3);
u  = @(t) u1(t) + u2(t);

t = linspace(0, 12, 1201)';
x12  = respond(f, u, t, 0);
xsum = respond(f, u1, t, 0) + respond(f, u2, t, 0);
xin  = respond(f, @(s) u(s - tau), t, tau);     % delayed input, started at tau
xout = interp1(t, x12, t - tau, "linear", 0);   % delayed output
fprintf("superposition gap:   %.2e\n", max(abs(x12 - xsum)));
fprintf("time-invariance gap: %.2e\n", max(abs(xin - xout)));

figure;
subplot(2, 1, 1); hold on;
plot(t, x12, "DisplayName", "response to $u_1 + u_2$");
plot(t, xsum, "--", "DisplayName", "sum of responses");
ylabel("$x$"); legend("Location", "best");
subplot(2, 1, 2); hold on;
plot(t, xin, "DisplayName", "response to delayed input");
plot(t, xout, "--", "DisplayName", "delayed response");
xlabel("time $t$ (s)"); ylabel("$x$"); legend("Location", "best");

function x = respond(f, u, t, t0)
    % Response to u starting from x(t0) = 0; x is zero before t0.
    keep = t >= t0 - 1e-9;
    x = zeros(size(t));
    [~, xk] = ode45(@(s, x) f(s, x, u(s)), t(keep), 0, odeset("MaxStep", 0.01));
    x(keep) = xk;
end
