% Cancelling an unstable pole with a zero fails when the pole is slightly off.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

s = tf("s");
C = (s - 1)/(s + 5);              % prefilter with a zero at s = 1
t = linspace(0, 20, 2001);
figure; hold on;
for delta = [0 1e-6 1e-4 1e-2]
    P = 1/((s - 1 - delta)*(s + 2));
    y = step(C*P, t);             % C*P keeps the unstable pole; minreal(C*P) would cancel it
    plot(t, y);
end
ylim([-0.1 0.3]);
xlabel("time t (s)"); ylabel("output x");
legend("\delta = 0", "\delta = 10^{-6}", "\delta = 10^{-4}", "\delta = 10^{-2}");

% Even an exact cancellation leaves the mode e^t inside the plant.
P0 = ss(1/((s - 1)*(s + 2)));
figure; initial(P0, [1e-6; 0], 20); grid on;
