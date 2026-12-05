% Modes of a spring-mass-damper (m = 1 kg) from the eigenvectors of A.
% ME 3017, Unit 5.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

k = 2; b = 3;              % try k = 4, b = 1 for complex eigenvalues
x0 = [2; 0];               % initial position and velocity

A = [0 1; -k -b];
[P, Lambda] = eig(A)       % columns of P are eigenvectors
Ahat = P \ A * P           % diagonal, with the eigenvalues on the diagonal
xhat0 = P \ x0             % modal initial state

t = linspace(0, 8, 400);
x = zeros(size(t));
for i = 1:numel(t)
    xt = expm(A*t(i)) * x0;
    x(i) = xt(1);
end
figure; hold on;
plot(t, x, "DisplayName", "$x(t)$");
if isreal(Lambda)
    for i = 1:2
        plot(t, P(1, i) * xhat0(i) * exp(Lambda(i, i)*t), "--", ...
             "DisplayName", sprintf("mode $\\lambda = %.2f$", Lambda(i, i)));
    end
end
xlabel("time $t$ (s)"); ylabel("position (m)"); legend("Location", "best");
